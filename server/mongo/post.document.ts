import { ObjectId } from "mongodb";

export type PostDocument = {
  _id: ObjectId;
  title: string;
  content: string;
  /**
   * A tagged image URL or scene (see StoredThumbnail). Unknown, because older documents hold a plain URL
   * string from before the field was removed; those are ignored when read.
   */
  thumbnail?: unknown;
  slug: string;
  authorId: ObjectId | null;
  assets: string[];
  categoryId?: ObjectId | null;
  seriesId?: ObjectId | null;
  tagIds?: ObjectId[];

  createdAt: string;
  updatedAt: string;
  deletedAt: string | null;
  publishedAt: string | null;
};
