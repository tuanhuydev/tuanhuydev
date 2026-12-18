import { headingLevel, paragraphAlign } from "@tuanhuydev/odx-render";
import { OdxRenderer, type OdxComponentProps } from "@tuanhuydev/odx-render/react";
import type { ComponentProps, CSSProperties } from "react";

export type MarkdownRendererProps = {
  content: string;
  className?: string;
  components?: ComponentProps<typeof OdxRenderer>["components"];
  /**
   * Added to every heading level, kept within h2–h6. A post whose sections are written as h1 renders them as
   * h2 with 1, and one written from h3 with -1, so the page keeps its one h1 (the title) and skips no level.
   */
  headingOffset?: number;
};

function headingWithOffset(offset: number) {
  function Heading({ node, id, children }: OdxComponentProps) {
    const Tag = `h${Math.min(6, Math.max(2, headingLevel(node) + offset))}` as "h2";
    const align = paragraphAlign(node);
    const style: CSSProperties | undefined = align ? { textAlign: align as CSSProperties["textAlign"] } : undefined;
    return (
      <Tag id={id} style={style}>
        {children}
      </Tag>
    );
  }
  return Heading;
}

/**
 * Server-safe renderer for post content (Markdown or .odx JSON), backed by @tuanhuydev/odx-render.
 * Output is plain HTML on the server; only Mermaid / AdBanner are client islands.
 */
const MarkdownRenderer = ({ content, className, components, headingOffset = 0 }: MarkdownRendererProps) => (
  <OdxRenderer
    source={content}
    className={className}
    components={headingOffset !== 0 ? { heading: headingWithOffset(headingOffset), ...components } : components}
    options={{ linkTarget: "_blank" }}
  />
);

export default MarkdownRenderer;
