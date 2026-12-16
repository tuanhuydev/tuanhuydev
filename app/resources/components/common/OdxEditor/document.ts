import { toOdx } from "@lib/utils/content";
import type { OdxDocument, OdxNode } from "@tuanhuydev/odx-render";
import { renderToHtml } from "@tuanhuydev/odx-render/html";

const EMPTY_PARAGRAPH: OdxNode = {
  type: "paragraph",
  version: 1,
  format: "",
  indent: 0,
  direction: "ltr",
  children: [],
};

const isEmptyParagraph = (node: OdxNode) => node.type === "paragraph" && !node.children?.length;

/**
 * Markdown converted by odx-render omits fields Lexical insists on: a list item without a numeric
 * `indent` throws and takes the whole list with it.
 */
function normalize(node: OdxNode, depth = 0): OdxNode {
  if (!node.children) return node;
  const childDepth = node.type === "list" ? depth + 1 : depth;
  return {
    format: "",
    direction: null,
    ...node,
    indent: node.type === "listitem" ? Math.max(0, depth - 1) : node.indent ?? 0,
    children: node.children.map((child) => normalize(child, childDepth)),
  };
}

/** Serialized editor state for a stored post. Lexical refuses a root without children. */
export function toEditorState(content: string): string {
  const { root } = toOdx(content);
  const children = root.children?.length ? root.children.map((child) => normalize(child)) : [EMPTY_PARAGRAPH];
  return JSON.stringify({ root: { ...root, format: "", indent: 0, direction: "ltr", version: 1, children } });
}

/** The editor keeps an empty paragraph after the last block so there is somewhere to type; don't store it. */
export function trimDocument({ root }: OdxDocument): OdxDocument {
  const children = [...(root.children ?? [])];
  while (children.length && isEmptyParagraph(children[children.length - 1])) children.pop();
  return { root: { ...root, children } };
}

/** What a reader would see, private blocks included: two documents with the same output are the same post. */
export const renderSignature = (doc: OdxDocument): string => renderToHtml(trimDocument(doc), { stripPrivate: false });
