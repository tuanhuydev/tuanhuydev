import { getSettings } from "../server/actions/metaActions";
import { BASE_URL } from "lib/commons/constants/base";
import { MetadataRoute } from "next";

export default async function robots(): Promise<MetadataRoute.Robots> {
  // Crawlers must still be able to fetch pages to see their noindex tag, so only the sitemap goes away.
  const indexable = (await getSettings())["seo.allowIndexing"] === "true";

  // One rule covers every crawler. Google ignores Crawl-delay and Host, so they are left out.
  return {
    rules: [{ userAgent: "*", allow: "/", disallow: ["/dashboard/", "/api/", "/auth/"] }],
    ...(indexable && { sitemap: `${BASE_URL}/sitemap.xml` }),
  };
}
