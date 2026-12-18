import { ImageResponse } from "next/og";

/** Size of every generated share image: 1200×630 is what Facebook, LinkedIn, Slack and X all crop to. */
export const OG_SIZE = { width: 1200, height: 630 };

/**
 * The site-wide share image from app/opengraph-image.tsx. A page that sets its own openGraph object does not
 * inherit that file, so it lists this explicitly.
 */
export const DEFAULT_OG_IMAGE = {
  url: "/opengraph-image",
  ...OG_SIZE,
  alt: "tuanhuydev — Huy Nguyen Tuan, Fullstack Software Engineer",
};

interface OgImageOptions {
  /** Small uppercase label above the title, e.g. "Writing" or a post's category. */
  eyebrow: string;
  title: string;
  /** Optional line under the title. */
  subtitle?: string;
}

/** The site's share image: the dark background and tan accent of the site, with the page's title. */
export function renderOgImage({ eyebrow, title, subtitle }: OgImageOptions) {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          padding: "72px 80px",
          background: "#0d1117",
          color: "#e6edf3",
        }}>
        <div style={{ display: "flex", alignItems: "center", gap: 14, fontSize: 26, color: "#c8956c" }}>
          <div style={{ width: 12, height: 12, borderRadius: 6, background: "#c8956c" }} />
          <span style={{ letterSpacing: 4, textTransform: "uppercase" }}>{eyebrow}</span>
        </div>
        <div style={{ display: "flex", flexDirection: "column", gap: 24 }}>
          <div
            style={{
              fontSize: title.length > 60 ? 60 : 76,
              fontWeight: 700,
              lineHeight: 1.1,
              letterSpacing: -2,
            }}>
            {title}
          </div>
          {subtitle && <div style={{ fontSize: 32, color: "#8b949e", lineHeight: 1.35 }}>{subtitle}</div>}
        </div>
        <div style={{ display: "flex", justifyContent: "space-between", fontSize: 28, color: "#8b949e" }}>
          <span style={{ color: "#e6edf3", fontWeight: 700 }}>tuanhuydev</span>
          <span>Huy Nguyen Tuan · Fullstack Software Engineer</span>
        </div>
      </div>
    ),
    OG_SIZE,
  );
}
