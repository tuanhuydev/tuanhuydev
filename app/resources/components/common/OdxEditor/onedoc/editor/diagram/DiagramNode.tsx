import type { JSX } from "react";
import {
  DecoratorNode,
  type DOMConversionMap,
  type DOMExportOutput,
  type EditorConfig,
  type LexicalEditor,
  type LexicalNode,
  type NodeKey,
  type SerializedLexicalNode,
  type Spread,
} from "lexical";
import DiagramCanvas from "./DiagramCanvas";
import { diagramToSvg } from "./render";
import { normalizeDiagramData, type DiagramData } from "./model";
import { TEMPLATE_LIST, type DiagramTemplateId } from "./templates";

export type { DiagramData } from "./model";
export type { DiagramTemplateId } from "./templates";

export type SerializedDiagramNode = Spread<{ data: DiagramData }, SerializedLexicalNode>;

function blankData(): DiagramData {
  return { version: 2, elements: [] };
}

export const DIAGRAM_TEMPLATES: { id: DiagramTemplateId; label: string; build: () => DiagramData }[] =
  TEMPLATE_LIST.map((template) => ({
    id: template.id,
    label: template.label,
    build: () => ({ version: 2, elements: template.build() }),
  }));

export class DiagramNode extends DecoratorNode<JSX.Element> {
  __data: DiagramData;
  // Not persisted — true only for the instance created directly by
  // $createDiagramNode() at insertion time, so a freshly-inserted diagram
  // opens straight into edit mode while a diagram loaded from a saved
  // document (via importJSON) opens as a view-only chart, per the editing
  // model: insert → edit → Save → view (hover to re-edit).
  __fresh: boolean;

  static getType(): string {
    return "diagram";
  }

  static clone(node: DiagramNode): DiagramNode {
    return new DiagramNode(node.__data, node.__key);
  }

  constructor(data?: DiagramData, key?: NodeKey) {
    super(key);
    this.__data = data ?? blankData();
    this.__fresh = false;
  }

  // Lets Markdown files carry diagrams: the importer leaves
  // <div data-onedoc-diagram="base64 json"> where a diagram fence was.
  static importDOM(): DOMConversionMap | null {
    return {
      div: (element: HTMLElement) => {
        const payload = element.getAttribute("data-onedoc-diagram");
        if (payload === null) return null;
        return {
          conversion: () => {
            try {
              const bytes = Uint8Array.from(atob(payload), (c) => c.charCodeAt(0));
              return { node: new DiagramNode(normalizeDiagramData(JSON.parse(new TextDecoder().decode(bytes)))) };
            } catch {
              return { node: null };
            }
          },
          priority: 4,
        };
      },
    };
  }

  static importJSON(serializedNode: SerializedDiagramNode): DiagramNode {
    // Older documents stored {cards, connections}; normalize upgrades them.
    return new DiagramNode(normalizeDiagramData(serializedNode.data));
  }

  exportJSON(): SerializedDiagramNode {
    return {
      ...super.exportJSON(),
      type: "diagram",
      version: 2,
      data: this.__data,
    };
  }

  // HTML flavour of a copied diagram: a picture other apps can show, with the full
  // data alongside so pasting into One Doc (importDOM above) restores the editable diagram.
  exportDOM(): DOMExportOutput {
    const div = document.createElement("div");
    const json = new TextEncoder().encode(JSON.stringify(this.__data));
    div.setAttribute("data-onedoc-diagram", btoa(Array.from(json, (b) => String.fromCharCode(b)).join("")));
    const picture = diagramToSvg(this.__data);
    if (picture) {
      const img = document.createElement("img");
      img.setAttribute("src", `data:image/svg+xml;base64,${btoa(unescape(encodeURIComponent(picture.svg)))}`);
      img.setAttribute("alt", "Diagram");
      img.setAttribute("width", String(Math.round(picture.width)));
      div.appendChild(img);
    }
    return { element: div };
  }

  createDOM(): HTMLElement {
    const div = document.createElement("div");
    div.className = "diagram-node-wrapper";
    return div;
  }

  updateDOM(): false {
    return false;
  }

  isInline(): false {
    return false;
  }

  getData(): DiagramData {
    return this.__data;
  }

  setData(data: DiagramData): void {
    const writable = this.getWritable();
    writable.__data = data;
  }

  decorate(_editor: LexicalEditor, _config: EditorConfig): JSX.Element {
    return <DiagramCanvas nodeKey={this.getKey()} data={this.__data} startInEditing={this.__fresh} />;
  }
}

export function $createDiagramNode(template: DiagramData = blankData()): DiagramNode {
  const node = new DiagramNode(template);
  node.__fresh = true;
  return node;
}

export function $isDiagramNode(node: LexicalNode | null | undefined): node is DiagramNode {
  return node instanceof DiagramNode;
}
