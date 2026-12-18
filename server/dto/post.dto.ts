import { thumbnailInputSchema } from "@app/resources/thumbnails/schema";
import { z } from "zod";

export const createPostSchema = z.object({
  title: z.string(),
  content: z.string(),
  thumbnail: thumbnailInputSchema.optional(),
  slug: z.string(),
  publishedAt: z.string().nullable().optional(),
  authorId: z.string().nullable().optional(),
  assets: z.array(z.string()).optional(),
  categoryId: z.string().nullable().optional(),
  seriesId: z.string().nullable().optional(),
  tagIds: z.array(z.string()).optional(),
});

export type CreatePostDTO = z.infer<typeof createPostSchema>;

export type UpdatePostDTO = Partial<CreatePostDTO>;
