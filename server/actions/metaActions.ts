import { DEFAULT_SETTINGS, Settings } from "@lib/meta/schema";
import { metaService } from "@server/services/MetaService";
import { unstable_cache } from "next/cache";
import { cache } from "react";

const fetchSettings = unstable_cache(() => metaService.getSettings(), ["meta"], { revalidate: 3600, tags: ["meta"] });

/** Site settings for rendering. Falls back to the defaults so a database error cannot take pages down. */
export const getSettings = cache(async (): Promise<Settings> => {
  try {
    return await fetchSettings();
  } catch (error) {
    console.error(error);
    return DEFAULT_SETTINGS;
  }
});
