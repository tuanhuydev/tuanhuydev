import { DEFAULT_OG_IMAGE } from "@resources/landing/ogImage";
import { Suspense } from "react";
import Loader from "@resources/components/common/Loader";
import PostsPage from "@resources/landing/PostsPage";
import { BASE_URL } from "lib/commons/constants/base";
import { Metadata } from "next";
import { getSettings } from "server/actions/metaActions";
import { getCategories } from "server/actions/categoryActions";
import { getAllSeries } from "server/actions/seriesActions";

interface PageProps {
  searchParams: Promise<{ category?: string; series?: string }>;
}

export async function generateMetadata({ searchParams }: PageProps): Promise<Metadata> {
  const { category, series } = await searchParams;

  let title = "Posts";
  const settings = await getSettings();
  const index = settings["seo.allowIndexing"] === "true";
  let description = settings["seo.postsDescription"];
  let canonicalPath = "/posts";

  if (category) {
    const categories = await getCategories();
    const match = categories.find((item) => item.slug === category);
    if (match) {
      title = `${match.name} Posts`;
      description = match.description ?? `Posts filed under ${match.name}.`;
      canonicalPath = `/posts?category=${match.slug}`;
    }
  } else if (series) {
    const seriesList = await getAllSeries();
    const match = seriesList.find((item) => item.slug === series);
    if (match) {
      title = `${match.name} Series`;
      description = match.description ?? `A series of posts: ${match.name}.`;
      canonicalPath = `/posts?series=${match.slug}`;
    }
  }

  return {
    title,
    description,
    openGraph: {
      images: [DEFAULT_OG_IMAGE],
      title,
      description,
      url: `${BASE_URL}${canonicalPath}`,
      siteName: "tuanhuydev",
      locale: "en_US",
      type: "website",
    },
    twitter: {
      images: [DEFAULT_OG_IMAGE.url],
      card: "summary_large_image",
      title,
      description,
    },
    alternates: { canonical: `${BASE_URL}${canonicalPath}` },
    robots: { index, follow: index },
  };
}

async function Content({ searchParams }: PageProps) {
  return <PostsPage searchParams={await searchParams} />;
}

export default function Page(props: PageProps) {
  return (
    <Suspense fallback={<Loader />}>
      <Content {...props} />
    </Suspense>
  );
}
