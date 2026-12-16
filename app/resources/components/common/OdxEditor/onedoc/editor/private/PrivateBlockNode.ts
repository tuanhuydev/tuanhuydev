import {
  $applyNodeReplacement,
  $getSelection,
  $isRootNode,
  ElementNode,
  type BaseSelection,
  type DOMConversionMap,
  type EditorConfig,
  type LexicalNode,
  type SerializedElementNode,
} from "lexical";

export type SerializedPrivateBlockNode = SerializedElementNode;

/** Attribute that marks a private block in HTML (import, export and the clipboard). */
export const PRIVATE_ATTRIBUTE = "data-onedoc-private";

/**
 * A run of top-level blocks the owner marked private. It is withheld from every other
 * audience by the filter in src/shared/privacy (the markdown form is `:::private`).
 */
export class PrivateBlockNode extends ElementNode {
  static getType(): string {
    return "privateblock";
  }

  static clone(node: PrivateBlockNode): PrivateBlockNode {
    return new PrivateBlockNode(node.__key);
  }

  static importJSON(serialized: SerializedPrivateBlockNode): PrivateBlockNode {
    return $createPrivateBlockNode().updateFromJSON(serialized);
  }

  static importDOM(): DOMConversionMap | null {
    return {
      div: (element) =>
        element.hasAttribute(PRIVATE_ATTRIBUTE)
          ? { conversion: () => ({ node: $createPrivateBlockNode() }), priority: 2 }
          : null,
    };
  }

  exportJSON(): SerializedPrivateBlockNode {
    return { ...super.exportJSON(), type: "privateblock", version: 1 };
  }

  createDOM(config: EditorConfig): HTMLElement {
    const element = document.createElement("div");
    element.className = config.theme.private ?? "editor-private";
    element.setAttribute(PRIVATE_ATTRIBUTE, "");
    return element;
  }

  updateDOM(): boolean {
    return false;
  }

  isInline(): false {
    return false;
  }

  canBeEmpty(): false {
    return false;
  }

  // Copying any part of a private block must carry the block along, so the label
  // survives the clipboard (Lexical's payload, and the plain text built from it).
  extractWithChild(): boolean {
    return true;
  }
}

export function $createPrivateBlockNode(): PrivateBlockNode {
  return $applyNodeReplacement(new PrivateBlockNode());
}

export function $isPrivateBlockNode(node: LexicalNode | null | undefined): node is PrivateBlockNode {
  return node instanceof PrivateBlockNode;
}

/** The private block that contains `node`, or `node` itself when it is one. */
export function $findPrivateBlock(node: LexicalNode): PrivateBlockNode | null {
  let current: LexicalNode | null = node;
  while (current) {
    if ($isPrivateBlockNode(current)) return current;
    current = current.getParent();
  }
  return null;
}

/**
 * The child of the document root that contains `node`. Not getTopLevelElement(): a table
 * cell is a shadow root, so for text in a cell that stops at the paragraph, not the table.
 */
function $rootChild(node: LexicalNode): LexicalNode | null {
  let current: LexicalNode | null = node;
  while (current) {
    const parent: LexicalNode | null = current.getParent();
    if ($isRootNode(parent)) return current;
    current = parent;
  }
  return null;
}

/** Top-level blocks (a private block counts as one) touched by the selection, in document order. */
export function $topLevelBlocks(selection: BaseSelection | null): LexicalNode[] {
  if (!selection) return [];
  const seen = new Set<string>();
  const blocks: LexicalNode[] = [];
  for (const node of selection.getNodes()) {
    const top = $isRootNode(node) ? null : $rootChild(node);
    if (top && !seen.has(top.getKey())) {
      seen.add(top.getKey());
      blocks.push(top);
    }
  }
  return blocks;
}

/** True when any part of the selection is inside a private block. */
export function $selectionTouchesPrivate(selection: BaseSelection | null = $getSelection()): boolean {
  if (!selection) return false;
  return selection.getNodes().some((node) => $findPrivateBlock(node) !== null);
}

export type PrivateState = "off" | "on" | "disabled";

export function $privateState(selection: BaseSelection | null = $getSelection()): PrivateState {
  const blocks = $topLevelBlocks(selection);
  if (blocks.length === 0) return "disabled";
  return blocks.every($isPrivateBlockNode) ? "on" : "off";
}

/**
 * Marks the top-level block(s) containing the selection private, or removes the mark when
 * they all already are. A selection inside a table cell wraps the whole table. Runs inside
 * one editor.update, so each direction is a single undo step.
 */
export function $togglePrivate(): boolean {
  const blocks = $topLevelBlocks($getSelection());
  if (blocks.length === 0) return false;
  if (blocks.every($isPrivateBlockNode)) {
    for (const block of blocks as PrivateBlockNode[]) {
      for (const child of block.getChildren()) block.insertBefore(child);
      block.remove();
    }
    return true;
  }
  const wrapper = $createPrivateBlockNode();
  blocks[0].insertBefore(wrapper);
  for (const block of blocks) {
    // Never nest: a private block in the selection is flattened into the new one.
    if ($isPrivateBlockNode(block)) {
      for (const child of block.getChildren()) wrapper.append(child);
      block.remove(); // moving children out does not remove the emptied parent
    } else {
      wrapper.append(block);
    }
  }
  return true;
}
