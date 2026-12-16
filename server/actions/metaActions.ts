import { DEFAULT_SETTINGS, Settings } from "@lib/meta/schema";
import { metaService } from "@server/services/MetaService";
import { cacheLife, cacheTag } from "next/cache";

async function fetchSettings(): Promise<Settings> {
  "use cache";
  cacheTag("meta");
  cacheLife("hours");

  return metaService.getSettings();
}

/** Site settings for rendering. Falls back to the defaults so a database error cannot take pages down. */
export async function getSettings(): Promise<Settings> {
  try {
    return await fetchSettings();
  } catch (error) {
    console.error(error);
    return DEFAULT_SETTINGS;
  }
}
