import { ObjectId } from "mongodb";

export type SeriesDocument = {
  _id: ObjectId;
  name: string;
  slug: string;
  description?: string;
  /**
   * A tagged image URL or scene (see StoredThumbnail). Unknown, because older documents hold a plain URL
   * string from before the field was removed; those are ignored when read.
   */
  thumbnail?: unknown;

  createdAt: string;
  updatedAt: string;
  deletedAt: string | null;
};
