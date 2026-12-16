import { looksLikeOdxJson, markdownToOdx, odxToMarkdown, parseOdx, stripPrivate } from "@tuanhuydev/odx-render";
import type { OdxDocument } from "@tuanhuydev/odx-render";

/**
 * Post content is either Markdown (posts written before the ODX editor) or serialized .odx JSON.
 * This is the single place that tells them apart.
 */
export const toOdx = (content: string = ""): OdxDocument =>
  looksLikeOdxJson(content) ? parseOdx(content) : markdownToOdx(content);

/** Public text of a post as Markdown, for word counts and similar. */
export const toPlainMarkdown = (content: string = ""): string =>
  looksLikeOdxJson(content) ? odxToMarkdown(stripPrivate(parseOdx(content))) : content;
