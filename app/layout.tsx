import { getSettings } from "../server/actions/metaActions";
import { toJsonLd } from "@lib/meta/schema";
import { ErrorBoundary } from "./resources/components/common/ErrorBoundary";
import Loader from "./resources/components/common/Loader";
import ThemeProvider from "./resources/components/common/providers/ThemeProvider";
import { TooltipProvider } from "@radix-ui/react-tooltip";
import { sourceCodeFont, spaceGrotesk } from "@resources/font";
import "@resources/styles/autofill.css";
import "@resources/styles/globals.css";
import "@resources/styles/mobile.css";
import { Analytics } from "@vercel/analytics/next";
import { SpeedInsights } from "@vercel/speed-insights/next";
import { BASE_URL, isDevelopmentEnv } from "lib/commons/constants/base";
import { type Metadata, type Viewport } from "next";
import Script from "next/script";
import { PropsWithChildren, Suspense } from "react";

export async function generateMetadata(): Promise<Metadata> {
  const settings = await getSettings();
  const verification = settings["seo.googleSiteVerification"];
  const handle = settings["seo.twitterHandle"];
  return {
    title: {
      default: settings["seo.homeTitle"],
      template: "%s | tuanhuydev",
    },
    description: settings["seo.siteDescription"],
    metadataBase: new URL(BASE_URL),
    authors: [{ name: settings["seo.authorName"], url: BASE_URL }],
    creator: settings["seo.authorName"],
    openGraph: {
      siteName: "tuanhuydev",
      locale: "en_US",
      type: "website",
    },
    twitter: {
      card: "summary_large_image",
      ...(handle && { creator: handle, site: handle }),
    },
    ...(settings["seo.allowIndexing"] === "false" && { robots: { index: false, follow: false } }),
    icons: {
      icon: [
        { url: "/favicon-16x16.png", sizes: "16x16", type: "image/png" },
        { url: "/favicon-32x32.png", sizes: "32x32", type: "image/png" },
      ],
      apple: "/apple-touch-icon.png",
    },
    manifest: "/site.webmanifest",
    // "default", not black-translucent: that runs the page under the iOS status bar, where iOS 26
    // blurs it. iOS reads this when the app is installed.
    appleWebApp: { capable: true, statusBarStyle: "default", title: "tuanhuydev" },
    ...(verification && { verification: { google: verification } }),
  };
}

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  // Lets the env(safe-area-inset-*) paddings work around the notch and home indicator.
  viewportFit: "cover",
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#ffffff" },
    { media: "(prefers-color-scheme: dark)", color: "#0d1117" },
  ],
};

export default async function RootLayout({ children }: PropsWithChildren) {
  const settings = await getSettings();
  const googleTag = settings["seo.googleTag"];
  const analytics = settings["seo.googleAnalytics"];
  const personLinkingData = {
    "@context": "https://schema.org",
    "@type": "Person",
    name: settings["seo.authorName"],
    alternateName: "tuanhuydev",
    url: BASE_URL,
    image: `${BASE_URL}/assets/images/avatar.jpeg`,
    jobTitle: settings["seo.jobTitle"],
    // No address here: scrapers harvest it from JSON-LD. The contact section links to it instead.
    knowsAbout: [
      "React",
      "Next.js",
      "TypeScript",
      "Node.js",
      "NestJS",
      "Kotlin",
      "Spring Boot",
      "AWS",
      "Micro frontends",
    ],
    sameAs: settings["seo.profiles"].split("\n").filter(Boolean),
  };
  const websiteLinkingData = {
    "@context": "https://schema.org",
    "@type": "WebSite",
    name: "tuanhuydev",
    url: BASE_URL,
  };

  return (
    <html
      lang="en"
      className={`${sourceCodeFont.className} ${spaceGrotesk.variable}`}
      suppressHydrationWarning
      data-scroll-behavior="smooth">
      <head>
        {/* In <head> rather than metadata.alternates: pages that set a canonical replace the layout's alternates. */}
        <link rel="alternate" type="application/rss+xml" title="tuanhuydev posts" href="/feed.xml" />
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: toJsonLd(personLinkingData) }} />
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: toJsonLd(websiteLinkingData) }} />
      </head>
      <body>
        <ThemeProvider>
          <ErrorBoundary>
            <Suspense fallback={<Loader />}>
              <TooltipProvider>{children}</TooltipProvider>
            </Suspense>
          </ErrorBoundary>
        </ThemeProvider>
        {isDevelopmentEnv && <SpeedInsights />}
        <Analytics />
        {(googleTag || analytics) && (
          <>
            <Script
              src={`https://www.googletagmanager.com/gtag/js?id=${googleTag || analytics}`}
              strategy="afterInteractive"
            />
            <Script id="google-tag-init" strategy="afterInteractive">
              {`
                window.dataLayer = window.dataLayer || [];
                function gtag(){dataLayer.push(arguments);}
                gtag('js', new Date());
                ${[...new Set([googleTag, analytics].filter(Boolean))]
                  .map((id) => `gtag('config', '${id}');`)
                  .join(" ")}
              `}
            </Script>
          </>
        )}
      </body>
    </html>
  );
}
