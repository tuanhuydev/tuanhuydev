import { requireUser } from "@server/utils/requireUser";
import { CategoryJSON, CategoryModel } from "@server/models/category.model";
import { categoryService } from "@server/services/CategoryService";
import { cacheLife, cacheTag } from "next/cache";
import { cache } from "react";

export async function getCategories(filter: Record<string, unknown> = {}): Promise<CategoryJSON[]> {
  "use cache";
  cacheTag("categories");
  cacheLife("hours");

  const models: CategoryModel[] = (await categoryService.getAllCategories(filter)) ?? [];
  return models.map((model) => model.toJSON());
}

export const getCategoryById = cache(async (id: string): Promise<CategoryJSON | null> => {
  await requireUser();
  const categoryModel = await categoryService.getOneCategory(id);
  return categoryModel ? categoryModel.toJSON() : null;
});
