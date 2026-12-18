import { requireUser } from "@server/utils/requireUser";
import { PostJSON, PostModel } from "@server/models/post.model";
import { postService } from "@server/services/PostService";
import { cacheLife, cacheTag } from "next/cache";
import { redirect } from "next/navigation";
import { cache } from "react";

export async function getPosts(filter: Record<string, unknown> = {}): Promise<PostJSON[]> {
  "use cache";
  cacheTag("posts");
  cacheLife("hours");

  const postModels: PostModel[] = (await postService.getAllPosts(filter)) ?? [];
  return postModels.map((postModel) => postModel.toJSON());
}

/** The post, or null if there is none: callers that render a page answer with a 404. */
export async function findPostBySlug(slug: string): Promise<PostJSON | null> {
  "use cache";
  cacheTag("posts");
  cacheLife("minutes");

  const postModel = await postService.getPostBySlug(slug);
  return postModel ? postModel.toJSON() : null;
}

export async function getPostBySlug(slug: string): Promise<PostJSON> {
  const post = await findPostBySlug(slug);
  // redirect() throws, so it stays outside the cached function.
  if (!post) redirect("/");
  return post;
}

// Not cached across requests: the editor must always open the latest content.
export const getPostById = cache(async (id: string): Promise<PostJSON | null> => {
  await requireUser();
  const postModel = await postService.getOnePost(id);
  return postModel ? postModel.toJSON() : null;
});
