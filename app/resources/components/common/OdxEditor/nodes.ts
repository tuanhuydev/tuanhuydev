import { EDITOR_NODES } from "./onedoc/editor/nodes";
import { HorizontalRuleNode } from "@lexical/react/LexicalHorizontalRuleNode";

/** One Doc's nodes, plus the divider that Markdown posts can contain. */
export const ODX_NODES = [...EDITOR_NODES, HorizontalRuleNode];
