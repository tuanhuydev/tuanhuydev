import BadRequestError from "@lib/commons/errors/BadRequestError";
import { thumbnailInputSchema, type StoredThumbnail } from "@app/resources/thumbnails/schema";

/**
 * Check and normalise a request's `thumbnail` before it is stored: a URL becomes `{ type: "image", url }`, a
 * scene (object or JSON text) becomes `{ type: "scene", scene }`, and an empty value becomes null. A body without the field is left as it is,
 * so an update that does not mention the thumbnail keeps the stored one.
 */
export function normalizeThumbnail<T extends { thumbnail?: unknown }>(
  body: T,
): T & { thumbnail?: StoredThumbnail | null } {
  if (!body || !("thumbnail" in body) || body.thumbnail === undefined)
    return body as T & { thumbnail?: StoredThumbnail | null };
  const parsed = thumbnailInputSchema.safeParse(body.thumbnail);
  if (!parsed.success) throw new BadRequestError(parsed.error.issues[0]?.message ?? "thumbnail is invalid");
  return { ...body, thumbnail: parsed.data };
}
