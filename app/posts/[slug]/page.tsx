import { Post } from "@app/resources/types/post.types";
import PostDetailPage from "@resources/landing/PostDetailPage";
import { toJsonLd } from "@lib/meta/schema";
import { toOdx } from "@lib/utils/content";
import { extractExcerpt } from "@tuanhuydev/odx-render";
import { BASE_URL } from "lib/commons/constants/base";
import { Metadata, ResolvingMetadata } from "next";
import { notFound } from "next/navigation";
import { getPostBySlug, getPosts } from "server/actions/blogActions";
import { getSettings } from "server/actions/metaActions";
import { getCategories } from "server/actions/categoryActions";
import { getAllSeries } from "server/actions/seriesActions";
import { getTags } from "server/actions/tagActions";

interface PageParams {
  params: Promise<{ slug: string }>;
}

export async function generateMetadata(props: PageParams, parent: ResolvingMetadata): Promise<Metadata> {
  const { slug } = await props.params;
  const post = await getPostBySlug(slug);
  if (!post || !post.publishedAt) return {};

  const [categories, tags, settings] = await Promise.all([getCategories(), getTags(), getSettings()]);
  const index = settings["seo.allowIndexing"] === "true";
  const author = settings["seo.authorName"];
  const handle = settings["seo.twitterHandle"];
  const category = categories.find((c) => c.id === post.categoryId);
  const postTags = tags.filter((tag) => post.tagIds?.includes(tag.id ?? ""));

  const previousImages = (await parent).openGraph?.images || [];
  const currentPostURL = new URL(`${BASE_URL}/posts/${slug}`);

  const cleanDescription = extractExcerpt(toOdx(post.content));

  const keywordList = [post.title, "tuanhuydev", category?.name, ...postTags.map((tag) => tag.name)].filter(
    Boolean,
  ) as string[];

  return {
    title: `${post.title} | tuanhuydev`,
    description: cleanDescription,
    keywords: keywordList.join(", "),
    authors: [{ name: author, url: BASE_URL }],
    creator: "Huy Nguyen Tuan",
    publisher: "tuanhuydev",
    robots: {
      index,
      follow: index,
      googleBot: {
        index,
        follow: index,
        "max-image-preview": "large",
        "max-snippet": -1,
        "max-video-preview": -1,
      },
    },
    openGraph: {
      title: post.title,
      description: cleanDescription,
      url: currentPostURL,
      siteName: "tuanhuydev",
      images: [
        {
          url: settings["seo.shareImage"],
          width: 1200,
          height: 630,
          alt: post.title,
        },
        ...previousImages,
      ],
      locale: "en_US",
      type: "article",
      publishedTime: post.publishedAt
        ? new Date(post.publishedAt).toISOString()
        : new Date(post.createdAt).toISOString(),
      modifiedTime: new Date(post.updatedAt).toISOString(),
      section: category?.name ?? "Technology",
      tags: postTags.length ? postTags.map((tag) => tag.name) : ["web development", "programming", "technology"],
    },
    twitter: {
      card: "summary_large_image",
      title: post.title,
      description: cleanDescription,
      images: [settings["seo.shareImage"]],
      ...(handle && { creator: handle }),
    },
    alternates: { canonical: currentPostURL },
  };
}

export async function generateStaticParams() {
  // Cache Components needs at least one entry; an unknown slug redirects home.
  const fallback = [{ slug: "not-found" }];
  try {
    const posts: Post[] = await getPosts({ publishedAt: true });
    return posts.length ? posts.map((post) => ({ slug: String(post.slug) })) : fallback;
  } catch {
    return fallback;
  }
}

function pickRelatedPosts(current: Post, candidates: Post[], limit: number): Post[] {
  const pool = candidates.filter((candidate) => candidate.slug !== current.slug);

  const byCategory = current.categoryId ? pool.filter((candidate) => candidate.categoryId === current.categoryId) : [];
  const bySeries = current.seriesId ? pool.filter((candidate) => candidate.seriesId === current.seriesId) : [];

  const related: Post[] = [];
  const seen = new Set<string>();
  const addAll = (list: Post[]) => {
    for (const candidate of list) {
      if (related.length >= limit) break;
      if (seen.has(candidate.slug)) continue;
      seen.add(candidate.slug);
      related.push(candidate);
    }
  };

  addAll(byCategory);
  addAll(bySeries);
  addAll(pool);

  return related.slice(0, limit);
}

export default async function Page(props: PageParams) {
  const { slug } = await props.params;

  const [post, allPosts, categories, series, settings] = await Promise.all([
    getPostBySlug(slug),
    getPosts({ publishedAt: true, sortBy: "publishedAt", sortOrder: "desc" }),
    getCategories(),
    getAllSeries(),
    getSettings(),
  ]);

  if (!post || !post.publishedAt) notFound();

  const category = categories.find((c) => c.id === post.categoryId) ?? null;
  const postSeries = series.find((s) => s.id === post.seriesId) ?? null;
  const relatedPosts = pickRelatedPosts(post, allPosts, 3);

  const blogPostingLinkingData = {
    "@context": "https://schema.org",
    "@type": "BlogPosting",
    headline: post.title,
    description: extractExcerpt(toOdx(post.content), 200),
    datePublished: post.publishedAt ? new Date(post.publishedAt).toISOString() : new Date(post.createdAt).toISOString(),
    dateModified: new Date(post.updatedAt).toISOString(),
    author: { "@type": "Person", name: settings["seo.authorName"], url: BASE_URL },
    publisher: { "@type": "Organization", name: "tuanhuydev", url: BASE_URL },
    mainEntityOfPage: { "@type": "WebPage", "@id": `${BASE_URL}/posts/${slug}` },
    articleSection: category?.name,
    keywords: category?.name,
  };

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: toJsonLd(blogPostingLinkingData) }} />
      <PostDetailPage post={post} category={category} series={postSeries} relatedPosts={relatedPosts} />
    </>
  );
}
