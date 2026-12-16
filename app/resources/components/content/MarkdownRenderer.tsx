import { OdxRenderer } from "@tuanhuydev/odx-render/react";
import type { ComponentProps } from "react";

export type MarkdownRendererProps = {
  content: string;
  className?: string;
  components?: ComponentProps<typeof OdxRenderer>["components"];
};

/**
 * Server-safe renderer for post content (Markdown or .odx JSON), backed by @tuanhuydev/odx-render.
 * Output is plain HTML on the server; only Mermaid / AdBanner are client islands.
 */
const MarkdownRenderer = ({ content, className, components }: MarkdownRendererProps) => (
  <OdxRenderer
    source={content}
    className={className}
    components={components}
    options={{ linkTarget: "_blank" }}
  />
);

export default MarkdownRenderer;
