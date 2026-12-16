import type { Klass, LexicalNode } from "lexical";
import { ListItemNode, ListNode } from "@lexical/list";
import { HeadingNode, QuoteNode } from "@lexical/rich-text";
import { CodeNode } from "@lexical/code";
import { LinkNode } from "@lexical/link";
import { TableCellNode, TableNode, TableRowNode } from "@lexical/table";
import { AdBannerNode } from "./adbanner/AdBannerNode";
import { DiagramNode } from "./diagram/DiagramNode";
import { ImageNode } from "./image/ImageNode";
import { PrivateBlockNode } from "./private/PrivateBlockNode";

/** Every node type a document can contain; shared by the editor and the importers. */
export const EDITOR_NODES: Klass<LexicalNode>[] = [
  ListNode,
  ListItemNode,
  HeadingNode,
  QuoteNode,
  CodeNode,
  LinkNode,
  TableNode,
  TableRowNode,
  TableCellNode,
  DiagramNode,
  ImageNode,
  AdBannerNode,
  PrivateBlockNode,
];
