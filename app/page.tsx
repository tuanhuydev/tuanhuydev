import { getSettings } from "../server/actions/metaActions";
import Transition from "./resources/components/common/Transition";
import LandingPage from "./resources/landing/LandingPage";
import { BASE_URL } from "lib/commons/constants/base";
import { Metadata } from "next";

// Use dynamic rendering only when necessary
// https://nextjs.org/docs/app/api-reference/file-conventions/route-segment-config
export const dynamic = "auto";
export const revalidate = 3600; // Revalidate content every hour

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
      images: [
        { url: image, width: 800, height: 600 },
        { url: image, width: 1800, height: 1600, alt: "My custom alt" },
      ],
      locale: "en_US",
      type: "website",
    },
    robots: {
      index,
      follow: index,
      googleBot: {
        index,
        follow: index,
        noimageindex: true,
        "max-video-preview": -1,
        "max-image-preview": "large",
        "max-snippet": -1,
      },
    },
    icons: {
      icon: "/favicon-16x16.png",
    },
    keywords: settings["seo.keywords"] || undefined,
    manifest: "/site.webmanifest",
    category: "technology",
    alternates: { canonical: BASE_URL },
  };
}

const LandingPageWrapper = ({ children }: { children: React.ReactNode }) => {
  return <Transition>{children}</Transition>;
};

export default function Home() {
  return (
    <LandingPageWrapper>
      <LandingPage />
    </LandingPageWrapper>
  );
}
