import { OG_SIZE, renderOgImage } from "@resources/landing/ogImage";

// Pages without their own share image (posts list, privacy, support) use this one.
export const alt = "tuanhuydev — Huy Nguyen Tuan, Fullstack Software Engineer";
export const size = OG_SIZE;
export const contentType = "image/png";

export default function Image() {
  return renderOgImage({
    eyebrow: "tuanhuydev.com",
    title: "Hi, I'm Huy.",
    subtitle: "Fullstack engineer writing about React, Next.js, micro-frontends and AI-assisted development.",
  });
}
