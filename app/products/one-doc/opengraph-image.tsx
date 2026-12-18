import { OG_SIZE, renderOgImage } from "@resources/landing/ogImage";

export const alt = "One Doc — a local-first document editor";
export const size = OG_SIZE;
export const contentType = "image/png";

export default function Image() {
  return renderOgImage({
    eyebrow: "One Doc",
    title: "A local-first document editor that's yours.",
    subtitle: "Real pages, markdown and diagrams. Your documents stay on your machine.",
  });
}
