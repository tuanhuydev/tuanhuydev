import { getSettings } from "../server/actions/metaActions";
import LandingPage from "./resources/landing/LandingPage";
import { BASE_URL } from "lib/commons/constants/base";
import { Metadata } from "next";

export async function generateMetadata(): Promise<Metadata> {
  const settings = await getSettings();
  const title = settings["seo.homeTitle"];
  const description = settings["seo.homeDescription"];
  const image = settings["seo.shareImage"];
  const index = settings["seo.allowIndexing"] === "true";

  return {
    title,
    description,
    openGraph: {
      title,
      description,
      url: BASE_URL,
      siteName: "tuanhuydev",
      // One image, sized by the platform: the stored share image's dimensions are not known here.
      images: [{ url: image, alt: "tuanhuydev — Huy Nguyen Tuan, Fullstack Software Engineer" }],
      locale: "en_US",
      type: "website",
    },
    robots: {
      index,
      follow: index,
      googleBot: {
        index,
        follow: index,
        "max-video-preview": -1,
        "max-image-preview": "large",
        "max-snippet": -1,
      },
    },
    twitter: { card: "summary_large_image", title, description, images: [image] },
    category: "technology",
    alternates: { canonical: BASE_URL },
  };
}

// No page-level fade-in: it kept the hero (the LCP element) invisible until hydration.
export default function Home() {
  return <LandingPage />;
}
