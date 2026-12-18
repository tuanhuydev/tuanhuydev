import { OG_SIZE, renderOgImage } from "@resources/landing/ogImage";
import { findPostBySlug } from "server/actions/blogActions";
import { getCategories } from "server/actions/categoryActions";

export const alt = "Post on tuanhuydev";
export const size = OG_SIZE;
export const contentType = "image/png";

export default async function Image({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const post = await findPostBySlug(slug);
  if (!post) return renderOgImage({ eyebrow: "Writing", title: "tuanhuydev" });

  const category = (await getCategories()).find((item) => item.id === post.categoryId);
  return renderOgImage({ eyebrow: category?.name ?? "Writing", title: post.title });
}
