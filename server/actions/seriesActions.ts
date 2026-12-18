import { requireUser } from "@server/utils/requireUser";
import { SeriesJSON, SeriesModel } from "@server/models/series.model";
import { seriesService } from "@server/services/SeriesService";
import { cacheLife, cacheTag } from "next/cache";
import { cache } from "react";

export async function getAllSeries(filter: Record<string, unknown> = {}): Promise<SeriesJSON[]> {
  "use cache";
  cacheTag("series");
  cacheLife("hours");

  const models: SeriesModel[] = (await seriesService.getAllSeries(filter)) ?? [];
  return models.map((model) => model.toJSON());
}

export const getSeriesById = cache(async (id: string): Promise<SeriesJSON | null> => {
  await requireUser();
  const seriesModel = await seriesService.getOneSeries(id);
  return seriesModel ? seriesModel.toJSON() : null;
});
