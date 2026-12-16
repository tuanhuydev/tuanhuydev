import { useRef } from "react";
import { RichTextPlugin } from "@lexical/react/LexicalRichTextPlugin";
import { ContentEditable } from "@lexical/react/LexicalContentEditable";
import { LexicalErrorBoundary } from "@lexical/react/LexicalErrorBoundary";
import { HistoryPlugin } from "@lexical/react/LexicalHistoryPlugin";
import { ListPlugin } from "@lexical/react/LexicalListPlugin";
import { CheckListPlugin } from "@lexical/react/LexicalCheckListPlugin";
import { LinkPlugin } from "@lexical/react/LexicalLinkPlugin";
import { TablePlugin } from "@lexical/react/LexicalTablePlugin";
import { TabIndentationPlugin } from "@lexical/react/LexicalTabIndentationPlugin";
import TableResizePlugin from "../content/TableResizePlugin";
import TableHandlesPlugin from "../content/TableHandlesPlugin";
import OutdentShortcutPlugin from "../content/OutdentShortcutPlugin";
import LinkPastePlugin from "../content/LinkPastePlugin";
import LinkOpenPlugin from "../content/LinkOpenPlugin";
import PrivateBlockPlugin from "../private/PrivateBlockPlugin";
import ClipboardPlugin from "../content/ClipboardPlugin";
import ChecklistRowSelectPlugin from "../content/ChecklistRowSelectPlugin";
import TrailingParagraphPlugin from "../content/TrailingParagraphPlugin";
import ImagePlugin from "../content/ImagePlugin";
import BlockHandlesPlugin from "./BlockHandlesPlugin";
import SlashMenuPlugin from "./SlashMenuPlugin";
import SelectionBubble from "./SelectionBubble";
import OutlineRail from "./OutlineRail";
import "./blocks.css";
import { HorizontalRulePlugin } from "@lexical/react/LexicalHorizontalRulePlugin";

function Placeholder(): React.JSX.Element {
  return <div className="ob-placeholder">Type '/' for commands</div>;
}

/**
 * Notion-style content area for .odx and Markdown: one wide, pageless column where every
 * top-level node is a block. Sibling of EditorContentArea; it shares the same Lexical document
 * and node plugins, but has its own chrome ('/' menu, block handles, selection bubble, rail)
 * and its own stylesheet (blocks.css, `ob-` prefixed).
 */
export default function BlocksContentArea(): React.JSX.Element {
  const scrollRef = useRef<HTMLDivElement>(null);

  return (
    <div className="ob-root">
      <div className="ob-scroll" ref={scrollRef}>
        <div className="ob-page">
          <RichTextPlugin
            contentEditable={<ContentEditable className="editor-input ob-input" />}
            placeholder={<Placeholder />}
            ErrorBoundary={LexicalErrorBoundary}
          />
          <HistoryPlugin />
          <ListPlugin />
          <CheckListPlugin />
          <ChecklistRowSelectPlugin />
          <LinkPlugin />
          <LinkPastePlugin />
          <LinkOpenPlugin />
          <ClipboardPlugin />
          <PrivateBlockPlugin />
          <TablePlugin />
          <TableResizePlugin />
          <TableHandlesPlugin />
          <ImagePlugin />
          <TabIndentationPlugin />
          <OutdentShortcutPlugin />
          <TrailingParagraphPlugin />
          <BlockHandlesPlugin />
          <SlashMenuPlugin />
          <HorizontalRulePlugin />
          <SelectionBubble />
        </div>
      </div>
      <OutlineRail scrollRef={scrollRef} />
    </div>
  );
}
