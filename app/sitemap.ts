import { cacheLife, cacheTag } from "next/cache";
import { getPosts } from "../server/actions/blogActions";
import { Post } from "./resources/types/post.types";
import { BASE_URL } from "lib/commons/constants/base";
import { MetadataRoute } from "next";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  "use cache";
  cacheTag("posts");
  cacheLife("hours");

  try {
    // Fetch only published posts since projects are not publicly accessible
    const posts = await getPosts({ published: true }).catch(() => []);

    const published = (posts as Post[]).filter((post) => post.slug && post.publishedAt);
    // Real dates only: a lastmod that changes on every deploy teaches Google to ignore it.
    const postDate = (post: Post) => new Date(post.updatedAt || post.publishedAt || post.createdAt);
    const latestPost = published.length
      ? new Date(Math.max(...published.map((post) => postDate(post).getTime())))
      : undefined;

    // Static pages with appropriate priority and change frequency
    const staticPages: MetadataRoute.Sitemap = [
      { url: BASE_URL, lastModified: latestPost, changeFrequency: "weekly", priority: 1.0 },
      { url: `${BASE_URL}/posts`, lastModified: latestPost, changeFrequency: "weekly", priority: 0.9 },
      { url: `${BASE_URL}/products/one-doc`, changeFrequency: "monthly", priority: 0.8 },
      { url: `${BASE_URL}/support`, changeFrequency: "yearly", priority: 0.3 },
      { url: `${BASE_URL}/privacy`, changeFrequency: "yearly", priority: 0.3 },
    ];

    // Dynamic blog post pages
    const postPages: MetadataRoute.Sitemap = published.map((post) => ({
      url: `${BASE_URL}/posts/${post.slug}`,
      lastModified: postDate(post),
      changeFrequency: "monthly" as const,
      priority: 0.7,
    }));

    return [...staticPages, ...postPages];
  } catch (error) {
    console.error("Error generating sitemap:", error);

    // Fallback sitemap with just static pages
    return [{ url: BASE_URL, changeFrequency: "weekly", priority: 1.0 }];
  }
}
