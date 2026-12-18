import { toOdx } from "@lib/utils/content";
import { extractExcerpt } from "@tuanhuydev/odx-render";
import { BASE_URL } from "lib/commons/constants/base";
import { getPosts } from "server/actions/blogActions";
import { getSettings } from "server/actions/metaActions";

const escapeXml = (value: string) =>
  value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

/** RSS 2.0 feed of published posts, newest first, for feed readers and aggregators. */
export async function GET() {
  const [posts, settings] = await Promise.all([
    getPosts({ publishedAt: true, sortBy: "publishedAt", sortOrder: "desc" }).catch(() => []),
    getSettings(),
  ]);

  const items = posts
    .filter((post) => post.slug && post.publishedAt)
    .slice(0, 50)
    .map((post) => {
      const url = `${BASE_URL}/posts/${post.slug}`;
      return `    <item>
      <title>${escapeXml(post.title)}</title>
      <link>${url}</link>
      <guid isPermaLink="true">${url}</guid>
      <pubDate>${new Date(post.publishedAt as string).toUTCString()}</pubDate>
      <description>${escapeXml(extractExcerpt(toOdx(post.content), 300))}</description>
    </item>`;
    })
    .join("\n");

  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">
  <channel>
    <title>tuanhuydev</title>
    <link>${BASE_URL}</link>
    <description>${escapeXml(settings["seo.postsDescription"] || "Posts by Huy Nguyen Tuan")}</description>
    <language>en</language>
    <atom:link href="${BASE_URL}/feed.xml" rel="self" type="application/rss+xml" />
${items}
  </channel>
</rss>
`;

  return new Response(xml, {
    headers: {
      "Content-Type": "application/rss+xml; charset=utf-8",
      "Cache-Control": "public, s-maxage=3600, stale-while-revalidate=86400",
    },
  });
}
