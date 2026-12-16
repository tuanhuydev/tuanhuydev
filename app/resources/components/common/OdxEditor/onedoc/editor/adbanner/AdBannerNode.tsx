import { useEffect, useState, type JSX } from "react";
import {
  $getNodeByKey,
  CLICK_COMMAND,
  COMMAND_PRIORITY_HIGH,
  COMMAND_PRIORITY_LOW,
  DecoratorNode,
  KEY_BACKSPACE_COMMAND,
  KEY_DELETE_COMMAND,
  type DOMConversionMap,
  type DOMExportOutput,
  type LexicalNode,
  type NodeKey,
  type SerializedLexicalNode,
  type Spread,
} from "lexical";
import { useLexicalComposerContext } from "@lexical/react/LexicalComposerContext";
import { useLexicalNodeSelection } from "@lexical/react/useLexicalNodeSelection";
import { safeImage, safeLink } from "../../shared/adBanner";

export type SerializedAdBannerNode = Spread<
  { imgUrl: string; link: string; alt?: string; description?: string },
  SerializedLexicalNode
>;

function AdBannerView({
  nodeKey,
  imgUrl,
  link,
  alt,
  description,
}: {
  nodeKey: NodeKey;
  imgUrl: string;
  link: string;
  alt: string;
  description: string;
}): JSX.Element {
  const [editor] = useLexicalComposerContext();
  const [selected, setSelected, clearSelection] = useLexicalNodeSelection(nodeKey);
  const [broken, setBroken] = useState(false);
  const src = safeImage(imgUrl);
  const href = safeLink(link);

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
          const target = event.target as HTMLElement | null;
          if (target?.closest(`[data-ad-banner-key="${nodeKey}"]`)) {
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

  const body = (
    <>
      <span className="ad-banner-thumb">
        {src && !broken ? (
          <img src={src} alt={alt} draggable={false} onError={() => setBroken(true)} />
        ) : (
          <span>Ad</span>
        )}
      </span>
      <span className="ad-banner-body">
        <span className="ad-banner-tag">Ad</span>
        {alt && <span className="ad-banner-title">{alt}</span>}
        {description && <span className="ad-banner-desc">{description}</span>}
      </span>
    </>
  );

  return (
    <div className={`ad-banner${selected ? " is-selected" : ""}`} data-ad-banner-key={nodeKey} contentEditable={false}>
      {href ? (
        <a href={href} target="_blank" rel="noopener noreferrer sponsored" className="ad-banner-card">
          {body}
        </a>
      ) : (
        <span className="ad-banner-card">{body}</span>
      )}
    </div>
  );
}

export class AdBannerNode extends DecoratorNode<JSX.Element> {
  __imgUrl: string;
  __link: string;
  __alt: string | undefined;
  __description: string | undefined;

  static getType(): string {
    return "ad-banner";
  }

  static clone(node: AdBannerNode): AdBannerNode {
    return new AdBannerNode(node.__imgUrl, node.__link, node.__alt, node.__description, node.__key);
  }

  constructor(imgUrl = "", link = "", alt?: string, description?: string, key?: NodeKey) {
    super(key);
    this.__imgUrl = imgUrl;
    this.__link = link;
    this.__alt = alt;
    this.__description = description;
  }

  static importJSON(serialized: SerializedAdBannerNode): AdBannerNode {
    return new AdBannerNode(serialized.imgUrl, serialized.link, serialized.alt, serialized.description);
  }

  exportJSON(): SerializedAdBannerNode {
    return {
      ...super.exportJSON(),
      type: "ad-banner",
      version: 1,
      imgUrl: this.__imgUrl,
      link: this.__link,
      alt: this.__alt,
      description: this.__description,
    };
  }

  static importDOM(): DOMConversionMap | null {
    return {
      div: (element: HTMLElement) => {
        if (!element.hasAttribute("data-onedoc-ad-banner")) return null;
        return {
          conversion: () => ({
            node: new AdBannerNode(
              element.getAttribute("data-img-url") ?? "",
              element.getAttribute("data-link") ?? "#",
              element.getAttribute("data-alt") ?? "",
              element.getAttribute("data-description") ?? "",
            ),
          }),
          priority: 2,
        };
      },
    };
  }

  exportDOM(): DOMExportOutput {
    const div = document.createElement("div");
    div.setAttribute("data-onedoc-ad-banner", "");
    div.setAttribute("data-img-url", this.__imgUrl);
    div.setAttribute("data-link", this.__link);
    div.setAttribute("data-alt", this.__alt ?? "");
    div.setAttribute("data-description", this.__description ?? "");
    return { element: div };
  }

  createDOM(): HTMLElement {
    const div = document.createElement("div");
    div.className = "ad-banner-wrapper";
    return div;
  }

  updateDOM(): false {
    return false;
  }

  isInline(): false {
    return false;
  }

  decorate(): JSX.Element {
    return (
      <AdBannerView
        nodeKey={this.getKey()}
        imgUrl={this.__imgUrl}
        link={this.__link}
        alt={this.__alt ?? ""}
        description={this.__description ?? ""}
      />
    );
  }
}

export function $createAdBannerNode(imgUrl: string, link: string, alt?: string, description?: string): AdBannerNode {
  return new AdBannerNode(imgUrl, link, alt, description);
}

export function $isAdBannerNode(node: LexicalNode | null | undefined): node is AdBannerNode {
  return node instanceof AdBannerNode;
}
