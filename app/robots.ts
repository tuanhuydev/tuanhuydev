import { getSettings } from "../server/actions/metaActions";
import { BASE_URL } from "lib/commons/constants/base";
import { MetadataRoute } from "next";

export default async function robots(): Promise<MetadataRoute.Robots> {
  // Crawlers must still be able to fetch pages to see their noindex tag, so only the sitemap goes away.
  const indexable = (await getSettings())["seo.allowIndexing"] === "true";

  return {
    rules: [
      {
        userAgent: "*",
        allow: ["/", "/posts/", "/privacy/"],
        disallow: ["/dashboard/", "/api/", "/auth/"],
        crawlDelay: 1,
      },
      { userAgent: "Mediapartners-Google", allow: "/" },
      { userAgent: "Googlebot", allow: "/" },
      { userAgent: "Googlebot-Image", allow: "/" },
      { userAgent: "Bingbot", allow: "/" },
      { userAgent: "Slurp", allow: "/" },
      { userAgent: "Baiduspider", allow: "/" },
      { userAgent: "YandexBot", allow: "/" },
    ],
    ...(indexable && { sitemap: `${BASE_URL}/sitemap.xml` }),
    host: BASE_URL,
  };
}
