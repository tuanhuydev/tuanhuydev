import { exportHtmlDocument } from "@tuanhuydev/odx-render/html";
import { toOdx } from "@lib/utils/content";
import { extractExcerpt } from "@tuanhuydev/odx-render";
import { BASE_URL } from "lib/commons/constants/base";
import { getPostBySlug } from "server/actions/blogActions";

export const revalidate = 60;
export const dynamicParams = true;

export async function GET(_request: Request, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const post = await getPostBySlug(slug);
  if (!post || !post.publishedAt) {
    return new Response("Not found", { status: 404 });
  }

  const html = exportHtmlDocument(
    toOdx(post.content),
    {
      title: post.title,
      description: extractExcerpt(toOdx(post.content)),
      canonical: `${BASE_URL}/posts/${slug}`,
      linkTarget: "_blank",
    },
  );

  return new Response(html, {
    headers: { "content-type": "text/html; charset=utf-8" },
  });
}
