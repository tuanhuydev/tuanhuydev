// The `ad-banner` content type, shared with the tuanhuydev blog (and odx-render):
//   JSON:     {"type":"ad-banner","version":1,"imgUrl","link","alt"?,"description"?}
//   Markdown: [ad-banner imgUrl="..." link="..." alt="..." description="..."]
// One Doc only renders, imports and exports it; there is no insert UI.

export interface AdBannerData {
  imgUrl: string;
  link: string;
  alt: string;
  description: string;
}

const ATTR = (name: string): RegExp => new RegExp(`${name}="([^"]*)"`);
const decodeQuotes = (s: string): string => s.replace(/&quot;/g, '"');
const encodeQuotes = (s: string): string => s.replace(/"/g, "&quot;");

/** Matches a whole paragraph that is only an ad-banner tag. */
export const AD_BANNER_LINE = /^\s*\[ad-banner\s+[^\]]+\]\s*$/;

/** Same attribute regexes as the blog; link defaults to "#", the rest to "". */
export function parseAdBannerSyntax(text: string): AdBannerData {
  const get = (name: string, fallback: string): string => {
    const m = ATTR(name).exec(text);
    return m ? decodeQuotes(m[1]) : fallback;
  };
  return {
    imgUrl: get("imgUrl", ""),
    link: get("link", "#"),
    alt: get("alt", ""),
    description: get("description", ""),
  };
}

export function adBannerToMarkdown(node: {
  imgUrl?: string;
  link?: string;
  alt?: string;
  description?: string;
}): string {
  const v = (s: string | undefined): string => encodeQuotes((s ?? "").replace(/[\r\n\]]+/g, " "));
  return `[ad-banner imgUrl="${v(node.imgUrl)}" link="${v(node.link)}" alt="${v(node.alt)}" description="${v(
    node.description,
  )}"]`;
}

/** Only http(s) links are ever made clickable. */
export function safeLink(url: string | undefined): string | null {
  const u = (url ?? "").trim();
  return /^https?:\/\//i.test(u) ? u : null;
}

/** Only http(s) or embedded image URLs are ever loaded. */
export function safeImage(url: string | undefined): string | null {
  const u = (url ?? "").trim();
  return /^https?:\/\//i.test(u) || /^data:image\/(png|jpe?g|gif|webp|bmp);base64,/i.test(u) ? u : null;
}
