import {
  ONEDOC_DOWNLOAD_URL,
  GOOGLE_ANALYTIC,
  GOOGLE_SITE_VERIFICATION,
  GOOGLE_TAG,
  S2_URL,
} from "../commons/constants/base";

/**
 * Every setting that can live in the `meta` collection. A key without a document uses `fallback`,
 * which is what the site used before settings were editable.
 *
 * Only public values belong here: they end up in page HTML. Secrets and connection strings stay in
 * environment variables.
 */
export type MetaKind = "text" | "textarea" | "url" | "path" | "boolean" | "googleTag" | "handle" | "urlList";

export interface MetaField {
  key: MetaKey;
  group: "Search" | "Sharing" | "Author" | "Tracking" | "App";
  label: string;
  kind: MetaKind;
  fallback: string;
  /** An empty value goes back to the fallback instead of being stored. */
  required?: boolean;
  help?: string;
}

const DESCRIPTION =
  "🚀 tuanhuydev is Huy Nguyen Tuan's personal website. He is a passionate, full-stack developer from Viet Nam ready to contribute to your business's success.";

const define = <K extends string>(fields: (Omit<MetaField, "key"> & { key: K })[]) => fields;

const FIELDS = define([
  {
    key: "seo.homeTitle",
    group: "Search",
    label: "Home page title",
    kind: "text",
    required: true,
    fallback: "tuanhuydev - Fullstack Software Engineer",
  },
  {
    key: "seo.homeDescription",
    group: "Search",
    label: "Home page description",
    kind: "textarea",
    required: true,
    fallback: DESCRIPTION,
    help: "Search results show about 50–160 characters.",
  },
  {
    key: "seo.siteDescription",
    group: "Search",
    label: "Default description",
    kind: "textarea",
    required: true,
    fallback:
      "Huy Nguyen Tuan's personal site. Fullstack engineer from Vietnam sharing posts on web development, React, Next.js, and software craft.",
    help: "Used by pages without their own description.",
  },
  {
    key: "seo.postsDescription",
    group: "Search",
    label: "Posts page description",
    kind: "textarea",
    required: true,
    fallback: "Thoughts on software engineering, career growth, and building things that matter.",
  },
  {
    key: "seo.keywords",
    group: "Search",
    label: "Home page keywords",
    kind: "text",
    fallback: "#WebDevelopment, #FullStack, #React, #Next.js, #Node.js, #AWS",
  },
  {
    key: "seo.allowIndexing",
    group: "Search",
    label: "Allow search engines to index the site",
    kind: "boolean",
    required: true,
    fallback: "true",
  },
  {
    key: "seo.googleSiteVerification",
    group: "Search",
    label: "Google site verification code",
    kind: "text",
    fallback: GOOGLE_SITE_VERIFICATION,
  },
  {
    key: "seo.shareImage",
    group: "Sharing",
    label: "Share image",
    kind: "path",
    required: true,
    fallback: "/assets/images/preview.png",
    help: "A path on this site or a full https URL.",
  },
  { key: "seo.twitterHandle", group: "Sharing", label: "X (Twitter) handle", kind: "handle", fallback: "@tuanhuydev" },
  { key: "seo.authorName", group: "Author", label: "Name", kind: "text", required: true, fallback: "Huy Nguyen Tuan" },
  { key: "seo.jobTitle", group: "Author", label: "Job title", kind: "text", fallback: "Fullstack Software Engineer" },
  {
    key: "seo.profiles",
    group: "Author",
    label: "Profile links",
    kind: "urlList",
    fallback: "https://github.com/tuanhuydev\nhttps://www.linkedin.com/in/tuanhuydev",
    help: "One URL per line.",
  },
  { key: "seo.googleTag", group: "Tracking", label: "Google tag ID", kind: "googleTag", fallback: GOOGLE_TAG },
  {
    key: "seo.googleAnalytics",
    group: "Tracking",
    label: "Google Analytics ID",
    kind: "googleTag",
    fallback: GOOGLE_ANALYTIC,
  },
  { key: "app.s2Url", group: "App", label: "S2 link", kind: "url", required: true, fallback: S2_URL },
  {
    key: "app.oneDocDownloadUrl",
    group: "App",
    label: "One Doc download folder",
    kind: "url",
    required: true,
    fallback: ONEDOC_DOWNLOAD_URL,
  },
]);

export type MetaKey = (typeof FIELDS)[number]["key"];
export type Settings = Record<MetaKey, string>;

export const META_FIELDS = FIELDS as MetaField[];

export const DEFAULT_SETTINGS = Object.fromEntries(META_FIELDS.map((f) => [f.key, f.fallback])) as Settings;

const isHttpUrl = (value: string) => {
  try {
    return ["http:", "https:"].includes(new URL(value).protocol);
  } catch {
    return false;
  }
};

const RULES: Record<MetaKind, [(value: string) => boolean, string]> = {
  text: [(v) => v.length <= 300 && !/[\r\n]/.test(v), "Keep it on one line, up to 300 characters."],
  textarea: [(v) => v.length <= 1000, "Keep it under 1000 characters."],
  url: [isHttpUrl, "Enter a full http(s) URL."],
  path: [(v) => /^\/(?!\/)\S*$/.test(v) || isHttpUrl(v), "Enter a path starting with / or a full URL."],
  boolean: [(v) => v === "true" || v === "false", "Must be true or false."],
  // These two are written into an inline script and meta tags, so the format is strict.
  googleTag: [(v) => /^[A-Z]{1,3}-[A-Z0-9-]{4,30}$/.test(v), "Looks like G-XXXXXXX or GT-XXXXXXX."],
  handle: [(v) => /^@\w{1,15}$/.test(v), "Starts with @, up to 15 letters or numbers."],
  urlList: [(v) => v.split("\n").every((line) => isHttpUrl(line.trim())), "One full URL per line."],
};

/** Returns an error message, or null when the value can be stored. Empty optional values are fine. */
export function validateSetting(field: MetaField, value: string): string | null {
  if (!value) return null;
  const [valid, message] = RULES[field.kind];
  return valid(value) ? null : message;
}

/** JSON for a <script> tag: `<` is escaped so a stored value cannot close the tag. */
export const toJsonLd = (data: unknown) => JSON.stringify(data).replace(/</g, "\\u003c");
