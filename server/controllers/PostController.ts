import BadRequestError from "@lib/commons/errors/BadRequestError";
import BaseError from "@lib/commons/errors/BaseError";
import UnauthorizedError from "@lib/commons/errors/UnauthorizedError";
import { withoutPrivate } from "@lib/utils/content";
import { makeSlug, transformTextToDashed } from "@lib/utils/helper";
import { CreatePostDTO, createPostSchema, UpdatePostDTO } from "@server/dto/post.dto";
import { PostJSON, PostModel } from "@server/models/post.model";
import { authService, AuthService } from "@server/services/AuthService";
import { postService } from "@server/services/PostService";
import Network from "@server/utils/network";
import { normalizeThumbnail } from "@server/utils/thumbnail";
import { revalidateTag } from "next/cache";
import { NextRequest } from "next/server";

export class PostController {
  public static instance: PostController;

  static makeInstance(authService: AuthService) {
    return PostController.instance ?? new PostController(authService);
  }

  constructor(private readonly authService: AuthService) {}

  async store(request: NextRequest) {
    const network = new Network(request);
    try {
      // Validate request body
      const body = normalizeThumbnail((await network.getBody()) as CreatePostDTO);
      const validation = createPostSchema.safeParse(body);
      if (!validation.success) throw new BadRequestError(validation?.error.toString());

      const currentUser = await this.authService.getCurrentUserProfile();
      if (!currentUser) throw new UnauthorizedError("Unauthenticated user");

      body.authorId = currentUser.id;
      body.slug = makeSlug(body.slug);
      const newPost = (await postService.createPost(body)) as unknown as PostModel;
      revalidateTag("posts", { expire: 0 });
      return network.successResponse(newPost.toJSON());
    } catch (error) {
      console.error(error);
      return network.failResponse(error as BaseError);
    }
  }

  private present(post: PostModel, signedIn: boolean): PostJSON {
    const json = post.toJSON();
    return signedIn ? json : { ...json, content: withoutPrivate(json.content) };
  }

  async getAll(request: NextRequest) {
    const network = new Network(request);
    try {
      const params: Record<string, unknown> = network.extractSearchParams();
      // Drafts and private blocks are for the signed-in author only.
      const signedIn = !!(await this.authService.getCurrentUserProfile());
      if (!signedIn) params.publishedAt = true;
      const postModels: PostModel[] = await postService.getAllPosts(params);

      const posts: PostJSON[] = postModels.map((post: PostModel) => this.present(post, signedIn));
      return network.successResponse(posts);
    } catch (error) {
      return network.failResponse(error as BaseError);
    }
  }

  async getOne(request: NextRequest, { id }: { id: string }) {
    const network = new Network(request);
    try {
      if (!id) throw new BadRequestError();

      const postById = await postService.getOnePost(id);
      const signedIn = !!(await this.authService.getCurrentUserProfile());
      // For anyone else a draft or deleted post looks the same as one that does not exist.
      if (!postById || (!signedIn && (!postById.isPublished() || postById.deletedAt !== null))) {
        throw new BadRequestError("Post not found");
      }

      return network.successResponse(this.present(postById, signedIn));
    } catch (error) {
      return network.failResponse(error as BaseError);
    }
  }

  async update(request: NextRequest, { id }: { id: string }) {
    const raw = (await request.json()) as UpdatePostDTO;
    if (!id || !raw) throw new BadRequestError();

    const network = new Network(request);
    try {
      const currentUser = await this.authService.getCurrentUserProfile();
      if (!currentUser) throw new UnauthorizedError("Unauthenticated user");

      // An image URL or a scene; a bad one is a 400, not a broken page.
      const body = normalizeThumbnail(raw);

      // Normalise only a slug that was actually edited: existing ones may contain capitals, and
      // rewriting them on an unrelated save would change the post's URL.
      if (body.slug && body.slug !== (await postService.getOnePost(id))?.slug) {
        body.slug = transformTextToDashed(body.slug);
      }

      const updated = await postService.updatePost(id, body);
      revalidateTag("posts", { expire: 0 });
      return network.successResponse(updated);
    } catch (error) {
      return network.failResponse(error as BaseError);
    }
  }

  async delete(request: NextRequest, { id }: { id: string }) {
    if (!id) throw new BadRequestError();
    const network = new Network(request);
    try {
      const currentUser = await this.authService.getCurrentUserProfile();
      if (!currentUser) throw new UnauthorizedError("Unauthenticated user");

      const deleted = await postService.deletePost(id);
      revalidateTag("posts", { expire: 0 });
      return network.successResponse(deleted);
    } catch (error) {
      return network.failResponse(error as BaseError);
    }
  }
}

export const postController = PostController.makeInstance(authService);
