import { extractExcerpt } from "@tuanhuydev/odx-render";
import { toOdx } from "../utils/content";
import type { Settings } from "./schema";

export interface SeoCheck {
  label: string;
  ok: boolean;
  detail: string;
}

type PublishedPost = { title: string; content: string };

const list = (titles: string[]) => titles.slice(0, 3).join(", ") + (titles.length > 3 ? ` +${titles.length - 3}` : "");

export function seoChecks(settings: Settings, published: PublishedPost[]): SeoCheck[] {
  const title = settings["seo.homeTitle"];
  const description = settings["seo.homeDescription"];
  const thin = published.filter((post) => extractExcerpt(toOdx(post.content)).length < 50).map((post) => post.title);
  const long = published.filter((post) => post.title.length > 60).map((post) => post.title);

  return [
    {
      label: "Indexing allowed",
      ok: settings["seo.allowIndexing"] === "true",
      detail: settings["seo.allowIndexing"] === "true" ? "Search engines can list the site" : "The site is hidden",
    },
    { label: "Home title length", ok: title.length >= 20 && title.length <= 60, detail: `${title.length} of 20–60` },
    {
      label: "Home description length",
      ok: description.length >= 50 && description.length <= 160,
      detail: `${description.length} of 50–160`,
    },
    {
      label: "Google verification",
      ok: !!settings["seo.googleSiteVerification"],
      detail: settings["seo.googleSiteVerification"] ? "Set" : "No verification code",
    },
    {
      label: "Analytics",
      ok: !!(settings["seo.googleTag"] || settings["seo.googleAnalytics"]),
      detail: settings["seo.googleTag"] || settings["seo.googleAnalytics"] || "No tracking ID",
    },
    {
      label: "Post descriptions",
      ok: !thin.length,
      detail: thin.length ? `Too short: ${list(thin)}` : "All long enough",
    },
    {
      label: "Post title length",
      ok: !long.length,
      detail: long.length ? `Over 60: ${list(long)}` : "All 60 or fewer",
    },
  ];
}
