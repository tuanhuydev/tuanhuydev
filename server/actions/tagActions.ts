import { requireUser } from "@server/utils/requireUser";
import { TagJSON, TagModel } from "@server/models/tag.model";
import { tagService } from "@server/services/TagService";
import { cacheLife, cacheTag } from "next/cache";
import { cache } from "react";

export async function getTags(filter: Record<string, unknown> = {}): Promise<TagJSON[]> {
  "use cache";
  cacheTag("tags");
  cacheLife("hours");

  const models: TagModel[] = (await tagService.getAllTags(filter)) ?? [];
  return models.map((model) => model.toJSON());
}

export const getTagById = cache(async (id: string): Promise<TagJSON | null> => {
  await requireUser();
  const tagModel = await tagService.getOneTag(id);
  return tagModel ? tagModel.toJSON() : null;
});
