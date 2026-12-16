import { useCallback, useEffect, useRef, type JSX } from "react";
import {
  $getNodeByKey,
  CLICK_COMMAND,
  COMMAND_PRIORITY_LOW,
  COMMAND_PRIORITY_HIGH,
  DecoratorNode,
  KEY_BACKSPACE_COMMAND,
  KEY_DELETE_COMMAND,
  type DOMConversionMap,
  type DOMExportOutput,
  type LexicalEditor,
  type LexicalNode,
  type NodeKey,
  type SerializedLexicalNode,
  type Spread,
} from "lexical";
import { useLexicalComposerContext } from "@lexical/react/LexicalComposerContext";
import { useLexicalNodeSelection } from "@lexical/react/useLexicalNodeSelection";

export type SerializedImageNode = Spread<{ src: string; altText: string; width?: number }, SerializedLexicalNode>;

const MIN_WIDTH = 32;

function ImageView({
  nodeKey,
  src,
  altText,
  width,
}: {
  nodeKey: NodeKey;
  src: string;
  altText: string;
  width?: number;
}): JSX.Element {
  const [editor] = useLexicalComposerContext();
  const [selected, setSelected, clearSelection] = useLexicalNodeSelection(nodeKey);
  const imgRef = useRef<HTMLImageElement>(null);

  useEffect(() => {
    const remove = (event: KeyboardEvent): boolean => {
      if (!selected) return false;
      event.preventDefault();
      editor.update(() => $getNodeByKey(nodeKey)?.remove());
      return true;
    };
    const unsubscribers = [
      editor.registerCommand(KEY_BACKSPACE_COMMAND, remove, COMMAND_PRIORITY_HIGH),
      editor.registerCommand(KEY_DELETE_COMMAND, remove, COMMAND_PRIORITY_HIGH),
      editor.registerCommand(
        CLICK_COMMAND,
        (event) => {
          if (event.target === imgRef.current) {
            if (!event.shiftKey) clearSelection();
            setSelected(true);
            return true;
          }
          return false;
        },
        COMMAND_PRIORITY_LOW,
      ),
    ];
    return () => unsubscribers.forEach((u) => u());
  }, [editor, nodeKey, selected, setSelected, clearSelection]);

  const startResize = useCallback(
    (event: React.PointerEvent) => {
      event.preventDefault();
      event.stopPropagation();
      const img = imgRef.current;
      if (!img) return;
      const startX = event.clientX;
      const startWidth = img.getBoundingClientRect().width;
      const onMove = (e: PointerEvent): void => {
        img.style.width = `${Math.max(MIN_WIDTH, startWidth + (e.clientX - startX))}px`;
      };
      const onUp = (): void => {
        window.removeEventListener("pointermove", onMove);
        window.removeEventListener("pointerup", onUp);
        const finalWidth = Math.round(img.getBoundingClientRect().width);
        editor.update(() => {
          const node = $getNodeByKey(nodeKey);
          if (node instanceof ImageNode) node.setWidth(finalWidth);
        });
      };
      window.addEventListener("pointermove", onMove);
      window.addEventListener("pointerup", onUp);
    },
    [editor, nodeKey],
  );

  return (
    <span className={`image-node${selected ? " is-selected" : ""}`}>
      <img ref={imgRef} src={src} alt={altText} draggable={false} style={width ? { width } : undefined} />
      {selected && (
        <span
          className="image-resize-handle"
          onPointerDown={startResize}
          aria-label="Resize image"
          role="presentation"
        />
      )}
    </span>
  );
}

export class ImageNode extends DecoratorNode<JSX.Element> {
  __src: string;
  __altText: string;
  __width: number | undefined;

  static getType(): string {
    return "image";
  }

  static clone(node: ImageNode): ImageNode {
    return new ImageNode(node.__src, node.__altText, node.__width, node.__key);
  }

  constructor(src: string, altText = "", width?: number, key?: NodeKey) {
    super(key);
    this.__src = src;
    this.__altText = altText;
    this.__width = width;
  }

  static importJSON(serialized: SerializedImageNode): ImageNode {
    return new ImageNode(serialized.src, serialized.altText, serialized.width);
  }

  exportJSON(): SerializedImageNode {
    return {
      ...super.exportJSON(),
      type: "image",
      version: 1,
      src: this.__src,
      altText: this.__altText,
      width: this.__width,
    };
  }

  static importDOM(): DOMConversionMap | null {
    return {
      img: (element: HTMLElement) => {
        const src = element.getAttribute("src") ?? "";
        // Only embedded pictures: remote URLs would be blocked and would break offline use.
        if (!/^data:image\//i.test(src)) return null;
        return {
          conversion: () => {
            const width = Number(element.getAttribute("width"));
            return { node: new ImageNode(src, element.getAttribute("alt") ?? "", width > 0 ? width : undefined) };
          },
          priority: 1,
        };
      },
    };
  }

  exportDOM(): DOMExportOutput {
    const img = document.createElement("img");
    img.setAttribute("src", this.__src);
    img.setAttribute("alt", this.__altText);
    if (this.__width) img.setAttribute("width", String(this.__width));
    return { element: img };
  }

  createDOM(): HTMLElement {
    const span = document.createElement("span");
    span.className = "image-node-wrapper";
    return span;
  }

  updateDOM(): false {
    return false;
  }

  isInline(): true {
    return true;
  }

  setWidth(width: number | undefined): void {
    this.getWritable().__width = width;
  }

  decorate(_editor: LexicalEditor): JSX.Element {
    return <ImageView nodeKey={this.getKey()} src={this.__src} altText={this.__altText} width={this.__width} />;
  }
}

export function $createImageNode(src: string, altText = "", width?: number): ImageNode {
  return new ImageNode(src, altText, width);
}

export function $isImageNode(node: LexicalNode | null | undefined): node is ImageNode {
  return node instanceof ImageNode;
}
