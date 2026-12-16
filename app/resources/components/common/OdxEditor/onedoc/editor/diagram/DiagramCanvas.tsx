import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type PointerEvent as ReactPointerEvent,
  type MouseEvent as ReactMouseEvent,
} from "react";
import { createPortal } from "react-dom";
import { useLexicalComposerContext } from "@lexical/react/LexicalComposerContext";
import {
  $getNodeByKey,
  CLICK_COMMAND,
  COMMAND_PRIORITY_HIGH,
  COMMAND_PRIORITY_LOW,
  KEY_BACKSPACE_COMMAND,
  KEY_DELETE_COMMAND,
} from "lexical";
import { useLexicalNodeSelection } from "@lexical/react/useLexicalNodeSelection";
import {
  ArrowDown,
  ArrowDownToLine,
  ArrowRight,
  ArrowUp,
  ArrowUpToLine,
  Check,
  ChevronDown,
  Circle,
  Copy,
  Diamond,
  Eraser,
  Hand,
  LayoutTemplate,
  Link2,
  Lock,
  LockOpen,
  Maximize2,
  Minimize2,
  Minus,
  MousePointer2,
  Pencil,
  Plus,
  Redo2,
  Scan,
  Square,
  StickyNote,
  Trash2,
  Type,
  Undo2,
  X,
} from "lucide-react";
import { $isDiagramNode } from "./DiagramNode";
import { DiagramScene, labelColor } from "./DiagramScene";
import {
  bindableAt,
  boundsOf,
  boxContains,
  boxesOverlap,
  canHoldText,
  centerOf,
  cloneElements,
  contentBounds,
  distance,
  elementAt,
  isBindable,
  isLinear,
  isShape,
  normalizeBox,
  removeElements,
  resolvePoints,
  snapAngle,
  toMap,
  translateElements,
  unionBounds,
  type Box,
} from "./geometry";
import {
  AUTO_COLOR,
  BACKGROUND_COLORS,
  DEFAULT_STYLE,
  FONT_FAMILY,
  FONT_SIZES,
  LINE_HEIGHT,
  STICKY_COLORS,
  STROKE_COLORS,
  TRANSPARENT,
  createElement,
  measureText,
  newId,
  type DiagramData,
  type DiagramElement,
  type ElementStyle,
  type ElementType,
  type Point,
} from "./model";
import { TEMPLATE_LIST, type DiagramTemplateId } from "./templates";

interface DiagramCanvasProps {
  nodeKey: string;
  data: DiagramData;
  startInEditing: boolean;
}

type Tool =
  | "select"
  | "hand"
  | "rectangle"
  | "diamond"
  | "ellipse"
  | "arrow"
  | "line"
  | "freedraw"
  | "text"
  | "sticky"
  | "eraser";

type Handle = "nw" | "n" | "ne" | "e" | "se" | "s" | "sw" | "w";

interface Viewport {
  x: number;
  y: number;
  zoom: number;
}

type Interaction =
  | { kind: "pan"; startX: number; startY: number; origX: number; origY: number }
  | { kind: "move"; start: Point; ids: Set<string>; before: DiagramElement[]; moved: boolean }
  | { kind: "resize"; handle: Handle; orig: DiagramElement; before: DiagramElement[] }
  | { kind: "endpoint"; which: "start" | "end"; orig: DiagramElement; before: DiagramElement[] }
  | { kind: "create"; id: string; start: Point; before: DiagramElement[] }
  | { kind: "freedraw"; id: string; before: DiagramElement[] }
  | { kind: "marquee"; start: Point; base: string[] }
  | { kind: "erase"; before: DiagramElement[]; erased: boolean };

type ContextMenuState =
  | { x: number; y: number; kind: "element"; id: string }
  | { x: number; y: number; kind: "canvas"; world: Point };

const TOOLS: { id: Tool; label: string; key: string; icon: React.JSX.Element }[] = [
  { id: "hand", label: "Hand (pan)", key: "H", icon: <Hand size={16} /> },
  { id: "select", label: "Select", key: "V", icon: <MousePointer2 size={16} /> },
  { id: "rectangle", label: "Rectangle", key: "R", icon: <Square size={16} /> },
  { id: "diamond", label: "Diamond", key: "D", icon: <Diamond size={16} /> },
  { id: "ellipse", label: "Ellipse", key: "O", icon: <Circle size={16} /> },
  { id: "arrow", label: "Arrow", key: "A", icon: <ArrowRight size={16} /> },
  { id: "line", label: "Line", key: "L", icon: <Minus size={16} /> },
  { id: "freedraw", label: "Draw", key: "P", icon: <Pencil size={16} /> },
  { id: "text", label: "Text", key: "T", icon: <Type size={16} /> },
  { id: "sticky", label: "Sticky note", key: "N", icon: <StickyNote size={16} /> },
  { id: "eraser", label: "Eraser", key: "E", icon: <Eraser size={16} /> },
];
const TOOL_BY_KEY = new Map(TOOLS.map((t) => [t.key.toLowerCase(), t.id]));
const DRAWING_TOOLS: Tool[] = ["rectangle", "diamond", "ellipse", "arrow", "line", "freedraw", "text", "sticky"];

// The inline frame is the same box in view and edit mode, so entering or
// leaving edit mode never moves the rest of the page. Its height is derived
// from the diagram's content (scaled to a typical page width) within
// [MIN_FRAME, MAX_FRAME]; content that doesn't fit is scaled down to fit.
// Full screen is the way to get more room.
const MIN_FRAME = 340;
const MAX_FRAME = 480;
const ASSUMED_WIDTH = 624;
const FRAME_CHROME = 10;
const MIN_ZOOM = 0.1;
const MAX_ZOOM = 4;
const HANDLE_PX = 8;
const VIEW_PADDING = 24;
const DEFAULT_SIZES: Partial<Record<ElementType, [number, number]>> = {
  rectangle: [160, 80],
  ellipse: [140, 80],
  diamond: [150, 100],
  sticky: [160, 160],
};

function initialFrameHeight(els: DiagramElement[]): number {
  const b = contentBounds(els);
  if (!b) return MIN_FRAME;
  const w = b.width + VIEW_PADDING * 2;
  const h = b.height + VIEW_PADDING * 2;
  const height = h * Math.min(1, ASSUMED_WIDTH / w) + FRAME_CHROME;
  return Math.round(Math.min(MAX_FRAME, Math.max(MIN_FRAME, height)));
}

function clampZoom(zoom: number): number {
  return Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, zoom));
}

function handlePositions(b: Box): [Handle, Point][] {
  const { x, y, width: w, height: h } = b;
  return [
    ["nw", [x, y]],
    ["n", [x + w / 2, y]],
    ["ne", [x + w, y]],
    ["e", [x + w, y + h / 2]],
    ["se", [x + w, y + h]],
    ["s", [x + w / 2, y + h]],
    ["sw", [x, y + h]],
    ["w", [x, y + h / 2]],
  ];
}

function withText(el: DiagramElement, text: string): DiagramElement {
  if (el.type === "text") {
    const size = measureText(text, el.fontSize);
    return { ...el, text, width: size.width, height: size.height };
  }
  return { ...el, text };
}

export default function DiagramCanvas({ nodeKey, data, startInEditing }: DiagramCanvasProps): React.JSX.Element {
  const [editor] = useLexicalComposerContext();
  // The whole diagram can be selected as a block (to copy, cut or delete it) while it is in view mode.
  const [blockSelected, setBlockSelected, clearBlockSelection] = useLexicalNodeSelection(nodeKey);
  useEffect(() => {
    // Same approach as ImageNode: Lexical clears a node selection on every click, so select from its click command.
    return editor.registerCommand(
      CLICK_COMMAND,
      (event) => {
        const target = event.target as HTMLElement | null;
        if (!viewRef.current || !target || !viewRef.current.contains(target)) return false;
        if (target.closest(".diagram-edit-overlay-btn")) return false;
        if (!event.shiftKey) clearBlockSelection();
        setBlockSelected(true);
        return true;
      },
      COMMAND_PRIORITY_LOW,
    );
  }, [editor, setBlockSelected, clearBlockSelection]);
  useEffect(() => {
    if (!blockSelected) return;
    const remove = (event: KeyboardEvent): boolean => {
      event.preventDefault();
      editor.update(() => $getNodeByKey(nodeKey)?.remove());
      return true;
    };
    const offs = [
      editor.registerCommand(KEY_BACKSPACE_COMMAND, remove, COMMAND_PRIORITY_HIGH),
      editor.registerCommand(KEY_DELETE_COMMAND, remove, COMMAND_PRIORITY_HIGH),
    ];
    return () => offs.forEach((off) => off());
  }, [editor, nodeKey, blockSelected]);

  const [elements, setElements] = useState<DiagramElement[]>(data.elements);
  const elementsRef = useRef(elements);
  elementsRef.current = elements;

  const [isEditing, setIsEditing] = useState(startInEditing);
  const [frameHeight] = useState(() => initialFrameHeight(data.elements));
  const [isFullscreen, setIsFullscreen] = useState(startInEditing);
  const [tool, setTool] = useState<Tool>("select");
  const [toolLocked, setToolLocked] = useState(false);
  const [style, setStyle] = useState<ElementStyle>(DEFAULT_STYLE);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [viewport, setViewport] = useState<Viewport>({ x: 40, y: 40, zoom: 1 });
  const viewportRef = useRef(viewport);
  viewportRef.current = viewport;
  const [marquee, setMarquee] = useState<Box | null>(null);
  const [editing, setEditing] = useState<{ id: string; isNew: boolean; before: DiagramElement[] } | null>(null);
  const [draftText, setDraftText] = useState("");
  const [connectFrom, setConnectFrom] = useState<string | null>(null);
  const [contextMenu, setContextMenu] = useState<ContextMenuState | null>(null);
  const [templatesOpen, setTemplatesOpen] = useState(false);
  const [historyVersion, setHistoryVersion] = useState(0);

  const stageRef = useRef<HTMLDivElement | null>(null);
  const [stageEl, setStageEl] = useState<HTMLDivElement | null>(null);
  const [rootEl, setRootEl] = useState<HTMLDivElement | null>(null);
  const menuRef = useRef<HTMLDivElement | null>(null);
  const templatesRef = useRef<HTMLDivElement | null>(null);
  const viewRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const interactionRef = useRef<Interaction | null>(null);
  const historyRef = useRef<{ past: DiagramElement[][]; future: DiagramElement[][] }>({ past: [], future: [] });
  const clipboardRef = useRef<DiagramElement[]>([]);
  const spaceHeldRef = useRef(false);
  const lastClickRef = useRef<{ time: number; x: number; y: number }>({ time: 0, x: 0, y: 0 });
  const lastPointerRef = useRef<Point | null>(null);
  // Snapshot taken when edit mode is entered, so Cancel can throw away the
  // whole editing session rather than just leaving edit mode.
  const editSnapshotRef = useRef<DiagramElement[]>(data.elements);
  const [fitScale, setFitScale] = useState(1);

  const map = useMemo(() => toMap(elements), [elements]);

  // ---------- persistence + history ----------

  const commit = useCallback(
    (next: DiagramElement[]) => {
      editor.update(() => {
        const node = $getNodeByKey(nodeKey);
        if ($isDiagramNode(node)) node.setData({ version: 2, elements: next });
      });
    },
    [editor, nodeKey],
  );

  useEffect(() => {
    if (!interactionRef.current) setElements(data.elements);
  }, [data]);

  function setLive(next: DiagramElement[]): void {
    elementsRef.current = next;
    setElements(next);
  }

  function record(before: DiagramElement[]): void {
    const history = historyRef.current;
    history.past.push(before);
    if (history.past.length > 100) history.past.shift();
    history.future = [];
    setHistoryVersion((v) => v + 1);
  }

  /** Apply a finished change: becomes one undo step and is saved into the document. */
  function apply(next: DiagramElement[], before: DiagramElement[] = elementsRef.current): void {
    record(before);
    setLive(next);
    commit(next);
  }

  function finalize(before: DiagramElement[]): void {
    if (elementsRef.current === before) return;
    record(before);
    commit(elementsRef.current);
  }

  function restore(next: DiagramElement[]): void {
    setLive(next);
    commit(next);
    const ids = new Set(next.map((el) => el.id));
    setSelectedIds((sel) => sel.filter((id) => ids.has(id)));
    setHistoryVersion((v) => v + 1);
  }

  function undo(): void {
    const history = historyRef.current;
    const prev = history.past.pop();
    if (!prev) return;
    history.future.push(elementsRef.current);
    restore(prev);
  }

  function redo(): void {
    const history = historyRef.current;
    const next = history.future.pop();
    if (!next) return;
    history.past.push(elementsRef.current);
    restore(next);
  }

  // ---------- viewport ----------

  function screenToWorld(clientX: number, clientY: number): Point {
    const rect = stageRef.current?.getBoundingClientRect();
    const vp = viewportRef.current;
    if (!rect) return [0, 0];
    return [(clientX - rect.left - vp.x) / vp.zoom, (clientY - rect.top - vp.y) / vp.zoom];
  }

  function zoomAt(sx: number, sy: number, nextZoom: number): void {
    setViewport((vp) => {
      const zoom = clampZoom(nextZoom);
      const wx = (sx - vp.x) / vp.zoom;
      const wy = (sy - vp.y) / vp.zoom;
      return { zoom, x: sx - wx * zoom, y: sy - wy * zoom };
    });
  }

  function zoomBy(factor: number): void {
    const el = stageRef.current;
    if (!el) return;
    zoomAt(el.clientWidth / 2, el.clientHeight / 2, viewportRef.current.zoom * factor);
  }

  function fitToContent(els: DiagramElement[] = elementsRef.current): void {
    const el = stageRef.current;
    if (!el) return;
    const width = el.clientWidth;
    const height = el.clientHeight;
    const b = contentBounds(els);
    if (!b) {
      setViewport({ x: width / 2 - 80, y: height / 2 - 40, zoom: 1 });
      return;
    }
    const padX = 72;
    const padTop = 72; // room for the floating tool palette
    const padBottom = 56;
    const zoom = clampZoom(
      Math.min(1, (width - padX * 2) / Math.max(b.width, 1), (height - padTop - padBottom) / Math.max(b.height, 1)),
    );
    setViewport({
      zoom,
      x: (width - b.width * zoom) / 2 - b.x * zoom,
      y: padTop + (height - padTop - padBottom - b.height * zoom) / 2 - b.y * zoom,
    });
  }

  const setStage = useCallback((el: HTMLDivElement | null) => {
    stageRef.current = el;
    setStageEl(el);
  }, []);

  // Fit the content into view whenever the editing surface (re)appears.
  useLayoutEffect(() => {
    if (isEditing && stageEl) fitToContent();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isEditing, isFullscreen, stageEl]);

  // ---------- selection helpers ----------

  const selectedElements = useMemo(() => elements.filter((el) => selectedIds.includes(el.id)), [elements, selectedIds]);

  function selectOnly(ids: string[]): void {
    setSelectedIds(ids);
  }

  function finishTool(): void {
    if (!toolLocked) setTool("select");
  }

  // ---------- text editing ----------

  function startTextEditing(id: string, isNew: boolean, before: DiagramElement[] = elementsRef.current): void {
    const el = elementsRef.current.find((item) => item.id === id);
    if (!el || !canHoldText(el)) return;
    setDraftText(el.text ?? "");
    setEditing({ id, isNew, before });
    setSelectedIds([id]);
    requestAnimationFrame(() => {
      const ta = textareaRef.current;
      if (ta) {
        ta.focus({ preventScroll: true });
        ta.select();
      }
    });
  }

  function updateDraft(text: string): void {
    setDraftText(text);
    if (!editing) return;
    const el = elementsRef.current.find((item) => item.id === editing.id);
    if (el?.type === "text") {
      setLive(elementsRef.current.map((item) => (item.id === el.id ? withText(item, text) : item)));
    }
  }

  function finishTextEditing(): void {
    const ed = editing;
    if (!ed) return;
    setEditing(null);
    const els = elementsRef.current;
    const el = els.find((item) => item.id === ed.id);
    if (!el) return;
    const text = draftText;
    let next: DiagramElement[];
    if (el.type === "text" && !text.trim()) {
      next = els.filter((item) => item.id !== el.id);
      setSelectedIds([]);
    } else {
      next = els.map((item) => (item.id === el.id ? withText(item, text) : item));
    }
    setLive(next);
    const unchanged =
      next.length === ed.before.length &&
      next.every((item, i) => item.id === ed.before[i].id && (item.text ?? "") === (ed.before[i].text ?? ""));
    if (!unchanged) {
      record(ed.before);
      commit(next);
    }
    stageRef.current?.focus({ preventScroll: true });
  }

  // ---------- editing commands ----------

  function deleteSelected(): void {
    if (selectedIds.length === 0) return;
    apply(removeElements(elementsRef.current, selectedIds));
    setSelectedIds([]);
  }

  function duplicateSelected(): void {
    if (selectedElements.length === 0) return;
    const copies = cloneElements(selectedElements, elementsRef.current, 16);
    apply([...elementsRef.current, ...copies]);
    setSelectedIds(copies.map((el) => el.id));
  }

  function pasteElements(source: DiagramElement[], at?: Point): void {
    if (source.length === 0) return;
    let copies = cloneElements(source, elementsRef.current, 0);
    const b = contentBounds(copies);
    const target = at ?? lastPointerRef.current;
    if (b && target) {
      copies = translateElements(copies, target[0] - (b.x + b.width / 2), target[1] - (b.y + b.height / 2));
    } else {
      copies = translateElements(copies, 24, 24);
    }
    apply([...elementsRef.current, ...copies]);
    setSelectedIds(copies.map((el) => el.id));
    setTool("select");
  }

  function reorder(kind: "front" | "back" | "forward" | "backward"): void {
    if (selectedIds.length === 0) return;
    const sel = new Set(selectedIds);
    const els = [...elementsRef.current];
    let next: DiagramElement[];
    if (kind === "front") next = [...els.filter((el) => !sel.has(el.id)), ...els.filter((el) => sel.has(el.id))];
    else if (kind === "back") next = [...els.filter((el) => sel.has(el.id)), ...els.filter((el) => !sel.has(el.id))];
    else {
      next = els;
      if (kind === "forward") {
        for (let i = next.length - 2; i >= 0; i--) {
          if (sel.has(next[i].id) && !sel.has(next[i + 1].id)) [next[i], next[i + 1]] = [next[i + 1], next[i]];
        }
      } else {
        for (let i = 1; i < next.length; i++) {
          if (sel.has(next[i].id) && !sel.has(next[i - 1].id)) [next[i], next[i - 1]] = [next[i - 1], next[i]];
        }
      }
    }
    apply(next);
  }

  function nudge(dx: number, dy: number): void {
    if (selectedIds.length === 0) return;
    const sel = new Set(selectedIds);
    apply(elementsRef.current.map((el) => (sel.has(el.id) ? translateElements([el], dx, dy)[0] : el)));
  }

  /** Cmd/Ctrl + arrow key: grow a flowchart from the selected shape. */
  function flowchartStep(dir: Point): void {
    if (selectedElements.length !== 1 || !isShape(selectedElements[0])) return;
    const from = selectedElements[0];
    const els = elementsRef.current;
    const gap = 80;
    let nx = from.x + dir[0] * (from.width + gap);
    let ny = from.y + dir[1] * (from.height + gap);
    for (let i = 0; i < 12; i++) {
      const box = { x: nx, y: ny, width: from.width, height: from.height };
      if (!els.some((el) => isShape(el) && boxesOverlap(box, el))) break;
      if (dir[0] !== 0) ny += from.height + 40;
      else nx += from.width + 40;
    }
    const node: DiagramElement = { ...from, id: newId(), x: nx, y: ny, text: "" };
    const arrow = createElement(
      "arrow",
      { points: [centerOf(from), centerOf(node)], startBinding: from.id, endBinding: node.id },
      { ...style, backgroundColor: TRANSPARENT },
    );
    apply([...els, node, arrow]);
    setSelectedIds([node.id]);
  }

  function insertTemplate(id: DiagramTemplateId): void {
    setTemplatesOpen(false);
    const template = TEMPLATE_LIST.find((t) => t.id === id);
    if (!template) return;
    let placed = template.build();
    if (placed.length === 0) return;
    const els = elementsRef.current;
    const existing = contentBounds(els);
    const incoming = contentBounds(placed);
    if (existing && incoming) {
      placed = translateElements(placed, existing.x + existing.width + 120 - incoming.x, existing.y - incoming.y);
    }
    const next = [...els, ...placed];
    apply(next);
    setSelectedIds(placed.map((el) => el.id));
    setTool("select");
    requestAnimationFrame(() => fitToContent(next));
  }

  function updateStyle(patch: Partial<ElementStyle>): void {
    setStyle((s) => ({ ...s, ...patch }));
    if (selectedIds.length === 0) return;
    const sel = new Set(selectedIds);
    apply(
      elementsRef.current.map((el) => {
        if (!sel.has(el.id)) return el;
        const next = { ...el, ...patch };
        return patch.fontSize !== undefined && el.type === "text" ? withText(next, el.text ?? "") : next;
      }),
    );
  }

  function startConnect(id: string): void {
    setConnectFrom(id);
    setSelectedIds([]);
    setTool("select");
  }

  // ---------- pointer interaction ----------

  function handleAt(
    p: Point,
  ):
    | { kind: "resize"; handle: Handle; el: DiagramElement }
    | { kind: "endpoint"; which: "start" | "end"; el: DiagramElement }
    | null {
    if (selectedIds.length !== 1) return null;
    const el = map.get(selectedIds[0]);
    if (!el) return null;
    const radius = (HANDLE_PX + 2) / viewportRef.current.zoom;
    if (el.type === "arrow" || el.type === "line") {
      const pts = resolvePoints(el, map);
      if (distance(p, pts[0]) <= radius) return { kind: "endpoint", which: "start", el };
      if (distance(p, pts[pts.length - 1]) <= radius) return { kind: "endpoint", which: "end", el };
      return null;
    }
    if (el.type === "freedraw") return null;
    for (const [handle, pos] of handlePositions(boundsOf(el, map))) {
      if (distance(p, pos) <= radius) return { kind: "resize", handle, el };
    }
    return null;
  }

  function onPointerDown(event: ReactPointerEvent<HTMLDivElement>): void {
    if (event.button === 2) return;
    const stage = stageRef.current;
    if (!stage) return;
    event.preventDefault();
    stage.focus({ preventScroll: true });
    setContextMenu(null);
    setTemplatesOpen(false);
    if (editing) {
      finishTextEditing();
      return;
    }

    const p = screenToWorld(event.clientX, event.clientY);
    lastPointerRef.current = p;
    const els = elementsRef.current;
    const zoom = viewportRef.current.zoom;
    const tol = 6 / zoom;
    stage.setPointerCapture(event.pointerId);

    const now = performance.now();
    const last = lastClickRef.current;
    const isDoubleClick = now - last.time < 350 && Math.hypot(event.clientX - last.x, event.clientY - last.y) < 6;
    lastClickRef.current = { time: isDoubleClick ? 0 : now, x: event.clientX, y: event.clientY };

    if (event.button === 1 || tool === "hand" || spaceHeldRef.current) {
      const vp = viewportRef.current;
      interactionRef.current = { kind: "pan", startX: event.clientX, startY: event.clientY, origX: vp.x, origY: vp.y };
      return;
    }

    if (connectFrom) {
      const from = map.get(connectFrom);
      const target = bindableAt(els, p, map, tol, [connectFrom]);
      if (from && target) {
        const arrow = createElement(
          "arrow",
          { points: [centerOf(from), centerOf(target)], startBinding: from.id, endBinding: target.id },
          { ...style, backgroundColor: TRANSPARENT },
        );
        apply([...els, arrow]);
        setSelectedIds([arrow.id]);
      }
      setConnectFrom(null);
      return;
    }

    if (isDoubleClick && tool === "select") {
      // Empty, unfilled shapes only hit near their outline, so fall back to the
      // shape's interior: double-clicking inside a shape labels the shape.
      const hit = elementAt(els, p, map, tol) ?? bindableAt(els, p, map, tol);
      if (hit && canHoldText(hit)) {
        startTextEditing(hit.id, false);
        return;
      }
      if (!hit) {
        createTextAt(p);
        return;
      }
    }

    switch (tool) {
      case "select": {
        const handle = handleAt(p);
        if (handle?.kind === "resize") {
          interactionRef.current = { kind: "resize", handle: handle.handle, orig: handle.el, before: els };
          return;
        }
        if (handle?.kind === "endpoint") {
          interactionRef.current = { kind: "endpoint", which: handle.which, orig: handle.el, before: els };
          return;
        }
        const hit = elementAt(els, p, map, tol);
        if (hit) {
          let nextSel: string[];
          if (event.shiftKey) {
            nextSel = selectedIds.includes(hit.id)
              ? selectedIds.filter((id) => id !== hit.id)
              : [...selectedIds, hit.id];
          } else {
            nextSel = selectedIds.includes(hit.id) ? selectedIds : [hit.id];
          }
          selectOnly(nextSel);
          if (nextSel.includes(hit.id)) {
            interactionRef.current = { kind: "move", start: p, ids: new Set(nextSel), before: els, moved: false };
          }
        } else {
          const base = event.shiftKey ? selectedIds : [];
          if (!event.shiftKey) selectOnly([]);
          interactionRef.current = { kind: "marquee", start: p, base };
          setMarquee({ x: p[0], y: p[1], width: 0, height: 0 });
        }
        return;
      }
      case "rectangle":
      case "diamond":
      case "ellipse":
      case "sticky": {
        const el = createElement(tool, { x: p[0], y: p[1], width: 0, height: 0 }, style);
        setLive([...els, el]);
        selectOnly([el.id]);
        interactionRef.current = { kind: "create", id: el.id, start: p, before: els };
        return;
      }
      case "arrow":
      case "line": {
        const startBind = bindableAt(els, p, map, tol);
        const el = createElement(
          tool,
          { points: [p, p], startBinding: startBind?.id ?? null, endBinding: null },
          { ...style, backgroundColor: TRANSPARENT },
        );
        setLive([...els, el]);
        selectOnly([el.id]);
        interactionRef.current = { kind: "create", id: el.id, start: p, before: els };
        return;
      }
      case "freedraw": {
        const el = createElement(
          "freedraw",
          { points: [p], x: p[0], y: p[1] },
          { ...style, backgroundColor: TRANSPARENT },
        );
        setLive([...els, el]);
        selectOnly([]);
        interactionRef.current = { kind: "freedraw", id: el.id, before: els };
        return;
      }
      case "text":
        createTextAt(p);
        finishTool();
        return;
      case "eraser": {
        const it: Interaction = { kind: "erase", before: els, erased: false };
        interactionRef.current = it;
        eraseAt(p, it);
        return;
      }
      default:
        return;
    }
  }

  function createTextAt(p: Point): void {
    const before = elementsRef.current;
    const fontSize = style.fontSize;
    const size = measureText("", fontSize);
    const el = createElement(
      "text",
      { x: p[0], y: p[1] - size.height / 2, width: size.width, height: size.height, text: "" },
      { ...style, backgroundColor: TRANSPARENT },
    );
    setLive([...before, el]);
    elementsRef.current = [...before, el];
    startTextEditing(el.id, true, before);
  }

  function eraseAt(p: Point, it: Extract<Interaction, { kind: "erase" }>): void {
    const els = elementsRef.current;
    const currentMap = toMap(els);
    const hit = elementAt(els, p, currentMap, 6 / viewportRef.current.zoom);
    if (!hit) return;
    setLive(removeElements(els, [hit.id]));
    it.erased = true;
  }

  function onPointerMove(event: ReactPointerEvent<HTMLDivElement>): void {
    const it = interactionRef.current;
    if (!it) return;
    if (it.kind === "pan") {
      setViewport((vp) => ({
        ...vp,
        x: it.origX + event.clientX - it.startX,
        y: it.origY + event.clientY - it.startY,
      }));
      return;
    }
    const p = screenToWorld(event.clientX, event.clientY);
    lastPointerRef.current = p;
    const els = elementsRef.current;
    const zoom = viewportRef.current.zoom;
    const tol = 6 / zoom;

    switch (it.kind) {
      case "move": {
        const dx = p[0] - it.start[0];
        const dy = p[1] - it.start[1];
        if (!it.moved && Math.hypot(dx, dy) * zoom < 2) return;
        it.moved = true;
        const beforeMap = toMap(it.before);
        setLive(
          it.before.map((el) => {
            if (!it.ids.has(el.id)) return el;
            if (!isLinear(el)) return { ...el, x: el.x + dx, y: el.y + dy };
            // A moved arrow keeps a binding only if its target moves with it.
            const keepStart = Boolean(el.startBinding && it.ids.has(el.startBinding));
            const keepEnd = Boolean(el.endBinding && it.ids.has(el.endBinding));
            const pts = resolvePoints(el, beforeMap);
            return {
              ...el,
              x: el.x + dx,
              y: el.y + dy,
              points: pts.map(([x, y]) => [x + dx, y + dy] as Point),
              startBinding: keepStart ? el.startBinding : null,
              endBinding: keepEnd ? el.endBinding : null,
            };
          }),
        );
        return;
      }
      case "resize": {
        const o = it.orig;
        let left = o.x;
        let top = o.y;
        let right = o.x + o.width;
        let bottom = o.y + o.height;
        const min = 8;
        if (it.handle.includes("w")) left = Math.min(p[0], right - min);
        if (it.handle.includes("e")) right = Math.max(p[0], left + min);
        if (it.handle.includes("n")) top = Math.min(p[1], bottom - min);
        if (it.handle.includes("s")) bottom = Math.max(p[1], top + min);
        if (event.shiftKey && it.handle.length === 2 && o.width > 0 && o.height > 0) {
          const scale = Math.max((right - left) / o.width, (bottom - top) / o.height);
          const w = o.width * scale;
          const h = o.height * scale;
          if (it.handle.includes("w")) left = right - w;
          else right = left + w;
          if (it.handle.includes("n")) top = bottom - h;
          else bottom = top + h;
        }
        let next: DiagramElement = { ...o, x: left, y: top, width: right - left, height: bottom - top };
        if (o.type === "text") {
          const fontSize = Math.max(8, Math.round(o.fontSize * ((bottom - top) / Math.max(o.height, 1))));
          const size = measureText(o.text ?? "", fontSize);
          next = {
            ...o,
            fontSize,
            width: size.width,
            height: size.height,
            x: it.handle.includes("w") ? o.x + o.width - size.width : o.x,
            y: it.handle.includes("n") ? o.y + o.height - size.height : o.y,
          };
        }
        setLive(els.map((el) => (el.id === o.id ? next : el)));
        return;
      }
      case "endpoint": {
        const o = it.orig;
        const other = it.which === "start" ? o.endBinding : o.startBinding;
        const target = bindableAt(els, p, map, tol, [o.id, other]);
        const raw = o.points ?? resolvePoints(o, map);
        const points: Point[] = it.which === "start" ? [p, ...raw.slice(1)] : [...raw.slice(0, -1), p];
        const next: DiagramElement = {
          ...o,
          points,
          ...(it.which === "start" ? { startBinding: target?.id ?? null } : { endBinding: target?.id ?? null }),
        };
        setLive(els.map((el) => (el.id === o.id ? next : el)));
        return;
      }
      case "create": {
        const el = els.find((item) => item.id === it.id);
        if (!el) return;
        if (el.type === "arrow" || el.type === "line") {
          const end = event.shiftKey ? snapAngle(it.start, p) : p;
          const target = bindableAt(els, end, map, tol, [el.id, el.startBinding]);
          setLive(
            els.map((item) =>
              item.id === el.id ? { ...item, points: [it.start, end], endBinding: target?.id ?? null } : item,
            ),
          );
          return;
        }
        let w = p[0] - it.start[0];
        let h = p[1] - it.start[1];
        if (event.shiftKey) {
          const s = Math.max(Math.abs(w), Math.abs(h));
          w = Math.sign(w || 1) * s;
          h = Math.sign(h || 1) * s;
        }
        const box = normalizeBox(it.start, [it.start[0] + w, it.start[1] + h]);
        setLive(els.map((item) => (item.id === el.id ? { ...item, ...box } : item)));
        return;
      }
      case "freedraw": {
        setLive(
          els.map((item) => {
            if (item.id !== it.id) return item;
            const pts = item.points ?? [];
            const lastPt = pts[pts.length - 1];
            if (lastPt && distance(lastPt, p) < 1.5 / zoom) return item;
            return { ...item, points: [...pts, p] };
          }),
        );
        return;
      }
      case "marquee": {
        const box = normalizeBox(it.start, p);
        setMarquee(box);
        const inside = els.filter((el) => boxContains(box, boundsOf(el, map))).map((el) => el.id);
        selectOnly(Array.from(new Set([...it.base, ...inside])));
        return;
      }
      case "erase":
        eraseAt(p, it);
        return;
    }
  }

  function onPointerUp(event: ReactPointerEvent<HTMLDivElement>): void {
    const it = interactionRef.current;
    interactionRef.current = null;
    if (stageRef.current?.hasPointerCapture(event.pointerId)) stageRef.current.releasePointerCapture(event.pointerId);
    if (!it) return;
    const els = elementsRef.current;

    switch (it.kind) {
      case "move":
        if (it.moved) finalize(it.before);
        return;
      case "resize":
      case "endpoint":
        finalize(it.before);
        return;
      case "create": {
        const el = els.find((item) => item.id === it.id);
        if (!el) return;
        if (el.type === "arrow" || el.type === "line") {
          const pts = el.points ?? [];
          if (pts.length < 2 || distance(pts[0], pts[pts.length - 1]) * viewportRef.current.zoom < 4) {
            setLive(it.before);
            selectOnly([]);
            return;
          }
          finalize(it.before);
          finishTool();
          return;
        }
        if (el.width * viewportRef.current.zoom < 4 && el.height * viewportRef.current.zoom < 4) {
          const [w, h] = DEFAULT_SIZES[el.type] ?? [120, 80];
          setLive(
            els.map((item) =>
              item.id === el.id
                ? { ...item, x: it.start[0] - w / 2, y: it.start[1] - h / 2, width: w, height: h }
                : item,
            ),
          );
        }
        finalize(it.before);
        finishTool();
        if (el.type === "sticky") startTextEditing(el.id, false);
        return;
      }
      case "freedraw": {
        const el = els.find((item) => item.id === it.id);
        if (!el) return;
        const b = boundsOf(el, map);
        setLive(els.map((item) => (item.id === el.id ? { ...item, ...b } : item)));
        finalize(it.before);
        return;
      }
      case "marquee":
        setMarquee(null);
        return;
      case "erase":
        if (it.erased) finalize(it.before);
        return;
      case "pan":
        return;
    }
  }

  function onContextMenu(event: ReactMouseEvent<HTMLDivElement>): void {
    event.preventDefault();
    if (editing) finishTextEditing();
    const p = screenToWorld(event.clientX, event.clientY);
    lastPointerRef.current = p;
    const hit = elementAt(elementsRef.current, p, map, 6 / viewportRef.current.zoom);
    if (hit) {
      if (!selectedIds.includes(hit.id)) setSelectedIds([hit.id]);
      setContextMenu({ x: event.clientX, y: event.clientY, kind: "element", id: hit.id });
    } else {
      setContextMenu({ x: event.clientX, y: event.clientY, kind: "canvas", world: p });
    }
  }

  // ---------- keyboard, clipboard, wheel (native listeners) ----------
  // Native listeners on the diagram root so events stop here and never reach
  // Lexical's own handlers on the document root (e.g. Backspace deleting the
  // whole diagram node, or a paste landing in the document text).

  const handlersRef = useRef({
    keydown: (_e: KeyboardEvent) => {},
    keyup: (_e: KeyboardEvent) => {},
    copy: (_e: ClipboardEvent) => {},
    cut: (_e: ClipboardEvent) => {},
    paste: (_e: ClipboardEvent) => {},
  });

  function isTextInput(target: EventTarget | null): boolean {
    const el = target as HTMLElement | null;
    return Boolean(el && (el.tagName === "TEXTAREA" || el.tagName === "INPUT"));
  }

  handlersRef.current.keydown = (e: KeyboardEvent) => {
    e.stopPropagation();
    const mod = e.metaKey || e.ctrlKey;
    if (isTextInput(e.target)) {
      if ((e.target as HTMLElement).classList.contains("diagram-text-editor")) {
        if (e.key === "Escape" || (e.key === "Enter" && mod)) {
          e.preventDefault();
          finishTextEditing();
        }
      }
      return;
    }
    if (e.key === " ") {
      spaceHeldRef.current = true;
      e.preventDefault();
      return;
    }
    if (e.key === "Escape") {
      e.preventDefault();
      if (contextMenu) setContextMenu(null);
      else if (templatesOpen) setTemplatesOpen(false);
      else if (connectFrom) setConnectFrom(null);
      else if (selectedIds.length > 0) setSelectedIds([]);
      else if (tool !== "select") setTool("select");
      else if (isFullscreen) setIsFullscreen(false);
      return;
    }
    if (mod) {
      const key = e.key.toLowerCase();
      if (key === "z") {
        e.preventDefault();
        if (e.shiftKey) redo();
        else undo();
      } else if (key === "y") {
        e.preventDefault();
        redo();
      } else if (key === "d") {
        e.preventDefault();
        duplicateSelected();
      } else if (key === "a") {
        e.preventDefault();
        setSelectedIds(elementsRef.current.map((el) => el.id));
      } else if (e.key === "ArrowUp" || e.key === "ArrowDown" || e.key === "ArrowLeft" || e.key === "ArrowRight") {
        e.preventDefault();
        const dir: Point =
          e.key === "ArrowUp" ? [0, -1] : e.key === "ArrowDown" ? [0, 1] : e.key === "ArrowLeft" ? [-1, 0] : [1, 0];
        flowchartStep(dir);
      }
      return;
    }
    if (e.key === "Delete" || e.key === "Backspace") {
      e.preventDefault();
      deleteSelected();
      return;
    }
    if (e.key === "Enter") {
      e.preventDefault();
      if (selectedElements.length === 1 && canHoldText(selectedElements[0])) {
        startTextEditing(selectedElements[0].id, false);
      }
      return;
    }
    if (e.key.startsWith("Arrow")) {
      e.preventDefault();
      const step = e.shiftKey ? 10 : 1;
      if (e.key === "ArrowUp") nudge(0, -step);
      else if (e.key === "ArrowDown") nudge(0, step);
      else if (e.key === "ArrowLeft") nudge(-step, 0);
      else nudge(step, 0);
      return;
    }
    if (e.altKey) return;
    const key = e.key.toLowerCase();
    if (key === "q") {
      setToolLocked((v) => !v);
      return;
    }
    const nextTool = TOOL_BY_KEY.get(key);
    if (nextTool) {
      e.preventDefault();
      setTool(nextTool);
      setConnectFrom(null);
    }
  };

  handlersRef.current.keyup = (e: KeyboardEvent) => {
    e.stopPropagation();
    if (e.key === " ") spaceHeldRef.current = false;
  };

  function copySelection(e: ClipboardEvent): boolean {
    if (selectedElements.length === 0) return false;
    clipboardRef.current = selectedElements;
    e.preventDefault();
    e.clipboardData?.setData("application/x-onedoc-diagram", JSON.stringify(selectedElements));
    e.clipboardData?.setData(
      "text/plain",
      selectedElements
        .map((el) => el.text)
        .filter(Boolean)
        .join("\n"),
    );
    return true;
  }

  handlersRef.current.copy = (e: ClipboardEvent) => {
    e.stopPropagation();
    if (isTextInput(e.target)) return;
    copySelection(e);
  };

  handlersRef.current.cut = (e: ClipboardEvent) => {
    e.stopPropagation();
    if (isTextInput(e.target)) return;
    if (copySelection(e)) deleteSelected();
  };

  handlersRef.current.paste = (e: ClipboardEvent) => {
    e.stopPropagation();
    if (isTextInput(e.target)) return;
    e.preventDefault();
    const raw = e.clipboardData?.getData("application/x-onedoc-diagram");
    if (raw) {
      try {
        const parsed = JSON.parse(raw) as DiagramElement[];
        if (Array.isArray(parsed)) pasteElements(parsed);
        return;
      } catch {
        // fall through to plain text
      }
    }
    const text = e.clipboardData?.getData("text/plain")?.trim();
    if (text) {
      const p = lastPointerRef.current ?? screenToWorld(0, 0);
      const size = measureText(text, style.fontSize);
      const el = createElement(
        "text",
        { x: p[0], y: p[1], width: size.width, height: size.height, text },
        { ...style, backgroundColor: TRANSPARENT },
      );
      apply([...elementsRef.current, el]);
      setSelectedIds([el.id]);
    }
  };

  useEffect(() => {
    if (!rootEl) return;
    const keydown = (e: KeyboardEvent): void => handlersRef.current.keydown(e);
    const keyup = (e: KeyboardEvent): void => handlersRef.current.keyup(e);
    const copy = (e: ClipboardEvent): void => handlersRef.current.copy(e);
    const cut = (e: ClipboardEvent): void => handlersRef.current.cut(e);
    const paste = (e: ClipboardEvent): void => handlersRef.current.paste(e);
    rootEl.addEventListener("keydown", keydown);
    rootEl.addEventListener("keyup", keyup);
    rootEl.addEventListener("copy", copy);
    rootEl.addEventListener("cut", cut);
    rootEl.addEventListener("paste", paste);
    return () => {
      rootEl.removeEventListener("keydown", keydown);
      rootEl.removeEventListener("keyup", keyup);
      rootEl.removeEventListener("copy", copy);
      rootEl.removeEventListener("cut", cut);
      rootEl.removeEventListener("paste", paste);
    };
  }, [rootEl]);

  // Pinch / Cmd+wheel zooms. Plain wheel pans in full screen; inline it is
  // left alone so the document keeps scrolling normally (use Space-drag or
  // the hand tool to pan inline).
  const fullscreenRef = useRef(isFullscreen);
  fullscreenRef.current = isFullscreen;
  useEffect(() => {
    if (!stageEl) return;
    function onWheel(e: WheelEvent): void {
      if (e.ctrlKey || e.metaKey) {
        e.preventDefault();
        const rect = stageEl!.getBoundingClientRect();
        zoomAt(e.clientX - rect.left, e.clientY - rect.top, viewportRef.current.zoom * Math.exp(-e.deltaY * 0.01));
        return;
      }
      if (!fullscreenRef.current) return;
      e.preventDefault();
      setViewport((vp) => ({ ...vp, x: vp.x - e.deltaX, y: vp.y - e.deltaY }));
    }
    stageEl.addEventListener("wheel", onWheel, { passive: false });
    return () => stageEl.removeEventListener("wheel", onWheel);
  }, [stageEl]);

  // Close floating menus on outside pointer-down / resize.
  useEffect(() => {
    if (!contextMenu && !templatesOpen) return;
    function close(e: Event): void {
      const target = e.target as Node | null;
      if (target && (menuRef.current?.contains(target) || templatesRef.current?.contains(target))) return;
      setContextMenu(null);
      setTemplatesOpen(false);
    }
    function closeAll(): void {
      setContextMenu(null);
      setTemplatesOpen(false);
    }
    window.addEventListener("pointerdown", close, true);
    window.addEventListener("resize", closeAll);
    return () => {
      window.removeEventListener("pointerdown", close, true);
      window.removeEventListener("resize", closeAll);
    };
  }, [contextMenu, templatesOpen]);

  // ---------- mode switching ----------

  function startEditing(): void {
    editSnapshotRef.current = elementsRef.current;
    historyRef.current = { past: [], future: [] };
    setIsEditing(true);
  }

  function resetTransientState(): void {
    setSelectedIds([]);
    setConnectFrom(null);
    setContextMenu(null);
    setTemplatesOpen(false);
    setEditing(null);
    setMarquee(null);
    setIsFullscreen(false);
    setTool("select");
    interactionRef.current = null;
  }

  function saveEditing(): void {
    if (editing) finishTextEditing();
    commit(elementsRef.current);
    resetTransientState();
    setIsEditing(false);
  }

  function cancelEditing(): void {
    const snapshot = editSnapshotRef.current;
    setLive(snapshot);
    commit(snapshot);
    resetTransientState();
    setIsEditing(false);
  }

  // ---------- view mode ----------

  const viewBounds = useMemo(() => contentBounds(elements), [elements]);
  const viewWidth = (viewBounds?.width ?? 0) + VIEW_PADDING * 2;
  const viewHeight = (viewBounds?.height ?? 0) + VIEW_PADDING * 2;

  useEffect(() => {
    if (isEditing) return;
    const el = viewRef.current;
    if (!el) return;
    function measure(): void {
      const available = el!.clientWidth;
      if (available <= 0) return;
      setFitScale(Math.min(1, (available - FRAME_CHROME) / viewWidth, (frameHeight - FRAME_CHROME) / viewHeight));
    }
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    return () => observer.disconnect();
  }, [isEditing, viewWidth, viewHeight, frameHeight]);

  if (!isEditing) {
    return (
      <div
        ref={viewRef}
        className={`diagram-node diagram-node-view${blockSelected ? " is-block-selected" : ""}`}
        style={{ height: frameHeight }}
        contentEditable={false}>
        {viewBounds ? (
          <svg
            className="diagram-view-svg"
            width={viewWidth * fitScale}
            height={viewHeight * fitScale}
            viewBox={`${viewBounds.x - VIEW_PADDING} ${viewBounds.y - VIEW_PADDING} ${viewWidth} ${viewHeight}`}>
            <DiagramScene elements={elements} map={map} />
          </svg>
        ) : (
          <div className="diagram-view-empty">Empty diagram</div>
        )}
        <button type="button" className="diagram-edit-overlay-btn" onClick={startEditing} title="Edit diagram">
          <Pencil size={13} />
          Edit
        </button>
      </div>
    );
  }

  // ---------- edit mode rendering ----------

  void historyVersion; // re-render trigger for undo/redo availability
  const canUndo = historyRef.current.past.length > 0;
  const canRedo = historyRef.current.future.length > 0;
  const zoom = viewport.zoom;

  const styleSource = selectedElements[0] ?? null;
  const current: ElementStyle = styleSource
    ? {
        strokeColor: styleSource.strokeColor,
        backgroundColor: styleSource.backgroundColor,
        strokeWidth: styleSource.strokeWidth,
        strokeStyle: styleSource.strokeStyle,
        roundness: styleSource.roundness,
        opacity: styleSource.opacity,
        fontSize: styleSource.fontSize,
      }
    : style;
  const typesInPlay: ElementType[] = selectedElements.length
    ? Array.from(new Set(selectedElements.map((el) => el.type)))
    : DRAWING_TOOLS.includes(tool)
    ? [tool as ElementType]
    : [];
  const showStylePanel = typesInPlay.length > 0 && !editing;
  const hasFillable = typesInPlay.some(
    (t) => t === "rectangle" || t === "diamond" || t === "ellipse" || t === "sticky",
  );
  const onlySticky = typesInPlay.length > 0 && typesInPlay.every((t) => t === "sticky");
  const hasEdges = typesInPlay.some((t) => t === "rectangle" || t === "sticky");
  const hasText = typesInPlay.some((t) => t !== "freedraw");
  const hasStroke = typesInPlay.some((t) => t !== "text" && t !== "sticky");

  function renderSelectionOverlay(): React.JSX.Element | null {
    const parts: React.JSX.Element[] = [];
    const pad = 4 / zoom;
    const handleSize = HANDLE_PX / zoom;

    if (connectFrom) {
      const from = map.get(connectFrom);
      if (from) {
        const b = boundsOf(from, map);
        parts.push(
          <rect
            key="connect-from"
            className="diagram-overlay-pending"
            x={b.x - pad * 2}
            y={b.y - pad * 2}
            width={b.width + pad * 4}
            height={b.height + pad * 4}
            vectorEffect="non-scaling-stroke"
          />,
        );
      }
    }

    if (selectedElements.length === 1 && !editing) {
      const el = selectedElements[0];
      if (el.type === "arrow" || el.type === "line") {
        const pts = resolvePoints(el, map);
        for (const [i, pt] of [pts[0], pts[pts.length - 1]].entries()) {
          parts.push(
            <circle
              key={`ep-${i}`}
              className="diagram-overlay-handle"
              cx={pt[0]}
              cy={pt[1]}
              r={handleSize / 1.6}
              vectorEffect="non-scaling-stroke"
            />,
          );
        }
      } else {
        const b = boundsOf(el, map);
        parts.push(
          <rect
            key="sel"
            className="diagram-overlay-box"
            x={b.x - pad}
            y={b.y - pad}
            width={b.width + pad * 2}
            height={b.height + pad * 2}
            vectorEffect="non-scaling-stroke"
          />,
        );
        if (el.type !== "freedraw") {
          for (const [handle, pos] of handlePositions(b)) {
            parts.push(
              <rect
                key={handle}
                className="diagram-overlay-handle"
                x={pos[0] - handleSize / 2}
                y={pos[1] - handleSize / 2}
                width={handleSize}
                height={handleSize}
                rx={2 / zoom}
                vectorEffect="non-scaling-stroke"
              />,
            );
          }
        }
      }
    } else if (selectedElements.length > 1) {
      const boxes = selectedElements.map((el) => boundsOf(el, map));
      boxes.forEach((b, i) =>
        parts.push(
          <rect
            key={`m-${i}`}
            className="diagram-overlay-member"
            x={b.x - pad}
            y={b.y - pad}
            width={b.width + pad * 2}
            height={b.height + pad * 2}
            vectorEffect="non-scaling-stroke"
          />,
        ),
      );
      const u = unionBounds(boxes);
      if (u) {
        parts.push(
          <rect
            key="union"
            className="diagram-overlay-box"
            x={u.x - pad * 2}
            y={u.y - pad * 2}
            width={u.width + pad * 4}
            height={u.height + pad * 4}
            vectorEffect="non-scaling-stroke"
          />,
        );
      }
    }

    if (marquee) {
      parts.push(
        <rect
          key="marquee"
          className="diagram-overlay-marquee"
          x={marquee.x}
          y={marquee.y}
          width={marquee.width}
          height={marquee.height}
          vectorEffect="non-scaling-stroke"
        />,
      );
    }
    return parts.length ? <g>{parts}</g> : null;
  }

  function renderTextEditor(): React.JSX.Element | null {
    if (!editing) return null;
    const el = map.get(editing.id);
    if (!el) return null;
    const fontSize = el.fontSize * zoom;
    const measured = measureText(draftText, el.fontSize);
    const base: CSSProperties = {
      fontSize,
      lineHeight: LINE_HEIGHT,
      fontFamily: FONT_FAMILY,
      color: labelColor(el),
    };
    let box: CSSProperties;
    if (el.type === "text") {
      box = {
        left: viewport.x + el.x * zoom,
        top: viewport.y + el.y * zoom,
        width: Math.max(measured.width + 24, 40) * zoom,
        height: measured.height * zoom,
        textAlign: "left",
      };
    } else if (el.type === "arrow" || el.type === "line") {
      const pts = resolvePoints(el, map);
      const mx = (pts[0][0] + pts[pts.length - 1][0]) / 2;
      const my = (pts[0][1] + pts[pts.length - 1][1]) / 2;
      const w = Math.max(measured.width + 24, 100);
      box = {
        left: viewport.x + (mx - w / 2) * zoom,
        top: viewport.y + (my - measured.height / 2) * zoom,
        width: w * zoom,
        height: measured.height * zoom,
        textAlign: "center",
        background: "var(--page-bg)",
      };
    } else {
      const inset = el.type === "diamond" ? Math.min(el.width, el.height) * 0.18 : 0;
      const innerH = el.height - inset * 2;
      const padTop = el.verticalAlign === "top" ? 8 : Math.max(0, (innerH - measured.height) / 2);
      box = {
        left: viewport.x + (el.x + inset) * zoom,
        top: viewport.y + (el.y + inset) * zoom,
        width: Math.max(1, el.width - inset * 2) * zoom,
        height: Math.max(innerH, measured.height) * zoom,
        paddingTop: padTop * zoom,
        paddingLeft: 8 * zoom,
        paddingRight: 8 * zoom,
        textAlign: "center",
      };
    }
    return (
      <textarea
        ref={textareaRef}
        className="diagram-text-editor"
        style={{ ...base, ...box }}
        value={draftText}
        spellCheck={false}
        onChange={(e) => updateDraft(e.target.value)}
        onBlur={() => finishTextEditing()}
        onPointerDown={(e) => e.stopPropagation()}
      />
    );
  }

  const stopPointer = {
    onPointerDown: (e: ReactPointerEvent) => e.stopPropagation(),
    onContextMenu: (e: ReactMouseEvent) => e.stopPropagation(),
  };

  const palette = (
    <div className="diagram-palette" {...stopPointer}>
      <button
        type="button"
        className={`diagram-palette-btn${toolLocked ? " is-active" : ""}`}
        onClick={() => setToolLocked((v) => !v)}
        title="Keep selected tool active after drawing (Q)">
        {toolLocked ? <Lock size={15} /> : <LockOpen size={15} />}
      </button>
      <span className="diagram-palette-sep" />
      {TOOLS.map((t) => (
        <button
          key={t.id}
          type="button"
          className={`diagram-palette-btn${tool === t.id ? " is-active" : ""}`}
          onClick={() => {
            setTool(t.id);
            setConnectFrom(null);
            if (t.id !== "select") setSelectedIds([]);
          }}
          title={`${t.label} — ${t.key}`}>
          {t.icon}
          <span className="diagram-palette-key">{t.key}</span>
        </button>
      ))}
    </div>
  );

  function Swatch({
    color,
    active,
    onPick,
  }: {
    color: string;
    active: boolean;
    onPick: () => void;
  }): React.JSX.Element {
    const isTransparent = color === TRANSPARENT;
    const isAuto = color === AUTO_COLOR;
    return (
      <button
        type="button"
        className={`diagram-swatch${active ? " is-active" : ""}${isTransparent ? " is-transparent" : ""}${
          isAuto ? " is-auto" : ""
        }`}
        style={isTransparent || isAuto ? undefined : { background: color }}
        onClick={onPick}
        title={isTransparent ? "Transparent" : isAuto ? "Default (follows theme)" : color}
      />
    );
  }

  function CustomColor({ value, onPick }: { value: string; onPick: (color: string) => void }): React.JSX.Element {
    const hex = /^#[0-9a-f]{6}$/i.test(value) ? value : "#888888";
    return (
      <label className="diagram-swatch is-custom" title="Custom color">
        <input type="color" value={hex} onChange={(e) => onPick(e.target.value)} />
      </label>
    );
  }

  const stylePanel = showStylePanel ? (
    <div className="diagram-style-panel" {...stopPointer}>
      {(hasStroke || hasText) && (
        <section>
          <h4>{hasStroke ? "Stroke" : "Text color"}</h4>
          <div className="diagram-swatch-row">
            {STROKE_COLORS.map((c) => (
              <Swatch
                key={c}
                color={c}
                active={current.strokeColor === c}
                onPick={() => updateStyle({ strokeColor: c })}
              />
            ))}
            <CustomColor value={current.strokeColor} onPick={(c) => updateStyle({ strokeColor: c })} />
          </div>
        </section>
      )}
      {hasFillable && (
        <section>
          <h4>Background</h4>
          <div className="diagram-swatch-row">
            {(onlySticky ? STICKY_COLORS : BACKGROUND_COLORS).map((c) => (
              <Swatch
                key={c}
                color={c}
                active={current.backgroundColor === c}
                onPick={() => updateStyle({ backgroundColor: c })}
              />
            ))}
            <CustomColor value={current.backgroundColor} onPick={(c) => updateStyle({ backgroundColor: c })} />
          </div>
        </section>
      )}
      {hasStroke && (
        <section>
          <h4>Stroke width</h4>
          <div className="diagram-option-row">
            {[1, 2, 4].map((w) => (
              <button
                key={w}
                type="button"
                className={`diagram-option${current.strokeWidth === w ? " is-active" : ""}`}
                onClick={() => updateStyle({ strokeWidth: w })}
                title={`${w}px`}>
                <span className="diagram-option-line" style={{ height: w }} />
              </button>
            ))}
          </div>
        </section>
      )}
      {hasStroke && (
        <section>
          <h4>Stroke style</h4>
          <div className="diagram-option-row">
            {(["solid", "dashed", "dotted"] as const).map((s) => (
              <button
                key={s}
                type="button"
                className={`diagram-option${current.strokeStyle === s ? " is-active" : ""}`}
                onClick={() => updateStyle({ strokeStyle: s })}
                title={s}>
                <span className={`diagram-option-line is-${s}`} />
              </button>
            ))}
          </div>
        </section>
      )}
      {hasEdges && (
        <section>
          <h4>Edges</h4>
          <div className="diagram-option-row">
            {(["sharp", "round"] as const).map((r) => (
              <button
                key={r}
                type="button"
                className={`diagram-option${current.roundness === r ? " is-active" : ""}`}
                onClick={() => updateStyle({ roundness: r })}
                title={r}>
                <span className={`diagram-option-edge is-${r}`} />
              </button>
            ))}
          </div>
        </section>
      )}
      {hasText && (
        <section>
          <h4>Font size</h4>
          <div className="diagram-option-row">
            {FONT_SIZES.map((f) => (
              <button
                key={f.value}
                type="button"
                className={`diagram-option is-text${current.fontSize === f.value ? " is-active" : ""}`}
                onClick={() => updateStyle({ fontSize: f.value })}>
                {f.label}
              </button>
            ))}
          </div>
        </section>
      )}
      <section>
        <h4>Opacity</h4>
        <input
          className="diagram-range"
          type="range"
          min={10}
          max={100}
          step={10}
          value={current.opacity}
          onChange={(e) => updateStyle({ opacity: Number(e.target.value) })}
        />
      </section>
      {selectedElements.length > 0 && (
        <>
          <section>
            <h4>Layers</h4>
            <div className="diagram-option-row">
              <button type="button" className="diagram-option" onClick={() => reorder("back")} title="Send to back">
                <ArrowDownToLine size={14} />
              </button>
              <button
                type="button"
                className="diagram-option"
                onClick={() => reorder("backward")}
                title="Send backward">
                <ArrowDown size={14} />
              </button>
              <button type="button" className="diagram-option" onClick={() => reorder("forward")} title="Bring forward">
                <ArrowUp size={14} />
              </button>
              <button type="button" className="diagram-option" onClick={() => reorder("front")} title="Bring to front">
                <ArrowUpToLine size={14} />
              </button>
            </div>
          </section>
          <section>
            <h4>Actions</h4>
            <div className="diagram-option-row">
              <button type="button" className="diagram-option" onClick={duplicateSelected} title="Duplicate (⌘D)">
                <Copy size={14} />
              </button>
              {selectedElements.length === 1 && isBindable(selectedElements[0]) && (
                <button
                  type="button"
                  className="diagram-option"
                  onClick={() => startConnect(selectedElements[0].id)}
                  title="Connect to another shape">
                  <Link2 size={14} />
                </button>
              )}
            </div>
          </section>
        </>
      )}
    </div>
  ) : null;

  const zoomControls = (
    <div className="diagram-zoom" {...stopPointer}>
      <div className="diagram-zoom-group">
        <button type="button" onClick={() => zoomBy(1 / 1.2)} title="Zoom out">
          <Minus size={14} />
        </button>
        <button
          type="button"
          className="diagram-zoom-value"
          onClick={() => zoomAt((stageRef.current?.clientWidth ?? 0) / 2, (stageRef.current?.clientHeight ?? 0) / 2, 1)}
          title="Reset to 100%">
          {Math.round(zoom * 100)}%
        </button>
        <button type="button" onClick={() => zoomBy(1.2)} title="Zoom in">
          <Plus size={14} />
        </button>
        <button type="button" onClick={() => fitToContent()} title="Zoom to fit">
          <Scan size={14} />
        </button>
      </div>
      <div className="diagram-zoom-group">
        <button type="button" onClick={undo} disabled={!canUndo} title="Undo (⌘Z)">
          <Undo2 size={14} />
        </button>
        <button type="button" onClick={redo} disabled={!canRedo} title="Redo (⇧⌘Z)">
          <Redo2 size={14} />
        </button>
      </div>
    </div>
  );

  const hint = connectFrom
    ? "Click the shape to connect to · Esc to cancel"
    : editing
    ? "Esc or click outside to finish"
    : tool === "hand"
    ? "Drag to pan"
    : selectedElements.length === 1 && isShape(selectedElements[0])
    ? "Enter to edit text · ⌘ + arrow keys to grow a flowchart"
    : "Double-click to add text · Space-drag to pan · ⌘-scroll to zoom";

  const header = (
    <div className="diagram-toolbar" {...stopPointer}>
      <div className="diagram-templates" ref={templatesRef}>
        <button
          type="button"
          className={`diagram-toolbar-btn${templatesOpen ? " is-active" : ""}`}
          onClick={() => setTemplatesOpen((v) => !v)}
          title="Insert a template">
          <LayoutTemplate size={14} />
          Templates
          <ChevronDown size={13} />
        </button>
        {templatesOpen && (
          <div className="diagram-templates-menu">
            {TEMPLATE_LIST.filter((t) => t.id !== "blank").map((t) => (
              <button key={t.id} type="button" className="diagram-context-item" onClick={() => insertTemplate(t.id)}>
                {t.label}
              </button>
            ))}
          </div>
        )}
      </div>
      <span className="diagram-toolbar-hint">{hint}</span>
      <div className="diagram-toolbar-actions">
        <button
          type="button"
          className="diagram-toolbar-btn diagram-toolbar-icon"
          onClick={() => setIsFullscreen((v) => !v)}
          title={isFullscreen ? "Exit full screen (Esc)" : "Full screen"}>
          {isFullscreen ? <Minimize2 size={14} /> : <Maximize2 size={14} />}
        </button>
        <button type="button" className="diagram-toolbar-btn" onClick={cancelEditing} title="Discard changes">
          <X size={14} />
          Cancel
        </button>
        <button type="button" className="diagram-toolbar-btn diagram-toolbar-save" onClick={saveEditing} title="Save">
          <Check size={14} />
          Save
        </button>
      </div>
    </div>
  );

  const stage = (
    <div
      ref={setStage}
      className={`diagram-stage tool-${tool}${connectFrom ? " is-connecting" : ""}`}
      tabIndex={0}
      style={{
        backgroundSize: `${20 * zoom}px ${20 * zoom}px`,
        backgroundPosition: `${viewport.x}px ${viewport.y}px`,
      }}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerCancel={onPointerUp}
      onContextMenu={onContextMenu}>
      <svg className="diagram-stage-svg">
        <g transform={`translate(${viewport.x} ${viewport.y}) scale(${zoom})`}>
          <DiagramScene elements={elements} map={map} hiddenLabelId={editing?.id} />
          {renderSelectionOverlay()}
        </g>
      </svg>
      {renderTextEditor()}
      {palette}
      {stylePanel}
      {zoomControls}
    </div>
  );

  const menuTarget = contextMenu?.kind === "element" ? map.get(contextMenu.id) : undefined;
  const menu = contextMenu
    ? createPortal(
        <div
          ref={menuRef}
          className="diagram-context-menu"
          style={{ left: contextMenu.x, top: contextMenu.y }}
          onContextMenu={(e) => e.preventDefault()}>
          {contextMenu.kind === "element" && menuTarget && (
            <>
              {selectedIds.length <= 1 && canHoldText(menuTarget) && (
                <button
                  type="button"
                  className="diagram-context-item"
                  onClick={() => {
                    setContextMenu(null);
                    startTextEditing(menuTarget.id, false);
                  }}>
                  <Type size={13} />
                  Edit text
                </button>
              )}
              {selectedIds.length <= 1 && isBindable(menuTarget) && (
                <button
                  type="button"
                  className="diagram-context-item"
                  onClick={() => {
                    setContextMenu(null);
                    startConnect(menuTarget.id);
                  }}>
                  <Link2 size={13} />
                  Connect to…
                </button>
              )}
              <button
                type="button"
                className="diagram-context-item"
                onClick={() => {
                  setContextMenu(null);
                  duplicateSelected();
                }}>
                <Copy size={13} />
                Duplicate
                <span className="diagram-context-key">⌘D</span>
              </button>
              <div className="diagram-context-sep" />
              <button
                type="button"
                className="diagram-context-item"
                onClick={() => {
                  setContextMenu(null);
                  reorder("front");
                }}>
                <ArrowUpToLine size={13} />
                Bring to front
              </button>
              <button
                type="button"
                className="diagram-context-item"
                onClick={() => {
                  setContextMenu(null);
                  reorder("back");
                }}>
                <ArrowDownToLine size={13} />
                Send to back
              </button>
              <div className="diagram-context-sep" />
              <button
                type="button"
                className="diagram-context-item is-danger"
                onClick={() => {
                  setContextMenu(null);
                  deleteSelected();
                }}>
                <Trash2 size={13} />
                Delete
                <span className="diagram-context-key">⌫</span>
              </button>
            </>
          )}
          {contextMenu.kind === "canvas" && (
            <>
              {clipboardRef.current.length > 0 && (
                <button
                  type="button"
                  className="diagram-context-item"
                  onClick={() => {
                    setContextMenu(null);
                    pasteElements(clipboardRef.current, contextMenu.world);
                  }}>
                  <Copy size={13} />
                  Paste here
                </button>
              )}
              <button
                type="button"
                className="diagram-context-item"
                onClick={() => {
                  setContextMenu(null);
                  const [w, h] = DEFAULT_SIZES.sticky!;
                  const el = createElement(
                    "sticky",
                    { x: contextMenu.world[0] - w / 2, y: contextMenu.world[1] - h / 2, width: w, height: h },
                    style,
                  );
                  const before = elementsRef.current;
                  apply([...before, el], before);
                  startTextEditing(el.id, false);
                }}>
                <StickyNote size={13} />
                Add sticky note here
              </button>
              <button
                type="button"
                className="diagram-context-item"
                onClick={() => {
                  setContextMenu(null);
                  createTextAt(contextMenu.world);
                }}>
                <Type size={13} />
                Add text here
              </button>
              {elements.length > 0 && (
                <button
                  type="button"
                  className="diagram-context-item"
                  onClick={() => {
                    setContextMenu(null);
                    setSelectedIds(elementsRef.current.map((el) => el.id));
                  }}>
                  <MousePointer2 size={13} />
                  Select all
                  <span className="diagram-context-key">⌘A</span>
                </button>
              )}
            </>
          )}
        </div>,
        document.body,
      )
    : null;

  if (isFullscreen) {
    // Portaled to <body> so position:fixed escapes the page/scroll container.
    return (
      <>
        <div
          className="diagram-node diagram-fullscreen-placeholder"
          style={{ height: frameHeight }}
          contentEditable={false}>
          Editing in full screen…
        </div>
        {createPortal(
          <div className="diagram-fullscreen-overlay" contentEditable={false}>
            <div ref={setRootEl} className="diagram-fullscreen-panel">
              {header}
              {stage}
            </div>
          </div>,
          document.body,
        )}
        {menu}
      </>
    );
  }

  return (
    <div
      ref={setRootEl}
      className="diagram-node diagram-node-editing"
      style={{ height: frameHeight }}
      contentEditable={false}>
      {header}
      {stage}
      {menu}
    </div>
  );
}
