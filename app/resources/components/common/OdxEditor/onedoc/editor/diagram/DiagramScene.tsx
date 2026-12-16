import type { CSSProperties } from "react";
import { resolvePoints, type ElementMap } from "./geometry";
import {
  AUTO_COLOR,
  FONT_FAMILY,
  LINE_HEIGHT,
  STICKY_INK,
  TRANSPARENT,
  measureText,
  type DiagramElement,
  type Point,
} from "./model";

export function resolveColor(color: string): string {
  return color === AUTO_COLOR ? "var(--diagram-ink)" : color;
}

export function labelColor(el: DiagramElement): string {
  if (el.type === "sticky" && el.strokeColor === AUTO_COLOR) return STICKY_INK;
  return resolveColor(el.strokeColor);
}

function dashArray(el: DiagramElement): string | undefined {
  const w = el.strokeWidth;
  if (el.strokeStyle === "dashed") return `${w * 4} ${w * 3}`;
  if (el.strokeStyle === "dotted") return `0.1 ${w * 2.6}`;
  return undefined;
}

function freedrawPath(pts: Point[]): string {
  if (pts.length === 0) return "";
  if (pts.length < 3) {
    const [a, b = a] = pts;
    return `M ${a[0]} ${a[1]} L ${b[0] + 0.1} ${b[1]}`;
  }
  let d = `M ${pts[0][0]} ${pts[0][1]}`;
  for (let i = 1; i < pts.length - 1; i++) {
    const mid: Point = [(pts[i][0] + pts[i + 1][0]) / 2, (pts[i][1] + pts[i + 1][1]) / 2];
    d += ` Q ${pts[i][0]} ${pts[i][1]} ${mid[0]} ${mid[1]}`;
  }
  const last = pts[pts.length - 1];
  return `${d} L ${last[0]} ${last[1]}`;
}

function arrowHeadPath(from: Point, to: Point, strokeWidth: number): string {
  const angle = Math.atan2(to[1] - from[1], to[0] - from[0]);
  const length = Math.min(10 + strokeWidth * 2.5, Math.hypot(to[0] - from[0], to[1] - from[1]) * 0.6);
  const spread = 0.45;
  const a: Point = [to[0] - length * Math.cos(angle - spread), to[1] - length * Math.sin(angle - spread)];
  const b: Point = [to[0] - length * Math.cos(angle + spread), to[1] - length * Math.sin(angle + spread)];
  return `M ${a[0]} ${a[1]} L ${to[0]} ${to[1]} L ${b[0]} ${b[1]}`;
}

function textStyle(el: DiagramElement): CSSProperties {
  return {
    color: labelColor(el),
    fontSize: el.fontSize,
    lineHeight: LINE_HEIGHT,
    fontFamily: FONT_FAMILY,
  };
}

function Label({ el, map }: { el: DiagramElement; map: ElementMap }): React.JSX.Element | null {
  if (!el.text) return null;

  if (el.type === "arrow" || el.type === "line") {
    const pts = resolvePoints(el, map);
    const a = pts[0];
    const b = pts[pts.length - 1];
    const size = measureText(el.text, el.fontSize);
    const width = size.width + 12;
    const height = size.height + 4;
    return (
      <foreignObject x={(a[0] + b[0]) / 2 - width / 2} y={(a[1] + b[1]) / 2 - height / 2} width={width} height={height}>
        <div className="diagram-label is-chip" style={textStyle(el)}>
          {el.text}
        </div>
      </foreignObject>
    );
  }

  if (el.type === "text") {
    return (
      <foreignObject x={el.x} y={el.y} width={Math.max(el.width, 1) + 2} height={Math.max(el.height, 1)}>
        <div className="diagram-label is-free" style={textStyle(el)}>
          {el.text}
        </div>
      </foreignObject>
    );
  }

  const inset = el.type === "diamond" ? Math.min(el.width, el.height) * 0.18 : 0;
  return (
    <foreignObject
      x={el.x + inset}
      y={el.y + inset}
      width={Math.max(1, el.width - inset * 2)}
      height={Math.max(1, el.height - inset * 2)}>
      <div className={`diagram-label${el.verticalAlign === "top" ? " is-top" : ""}`} style={textStyle(el)}>
        {el.text}
      </div>
    </foreignObject>
  );
}

export function ElementView({
  el,
  map,
  hideLabel,
}: {
  el: DiagramElement;
  map: ElementMap;
  hideLabel?: boolean;
}): React.JSX.Element {
  const stroke = resolveColor(el.strokeColor);
  const fill = el.backgroundColor === TRANSPARENT ? "none" : el.backgroundColor;
  const common = {
    stroke,
    strokeWidth: el.strokeWidth,
    strokeDasharray: dashArray(el),
    strokeLinecap: "round" as const,
    strokeLinejoin: "round" as const,
    fill,
  };
  let shape: React.JSX.Element | null = null;

  switch (el.type) {
    case "rectangle": {
      const r = el.roundness === "round" ? Math.min(14, el.width * 0.2, el.height * 0.2) : 0;
      shape = <rect x={el.x} y={el.y} width={el.width} height={el.height} rx={r} ry={r} {...common} />;
      break;
    }
    case "sticky":
      shape = (
        <rect
          className="diagram-sticky"
          x={el.x}
          y={el.y}
          width={el.width}
          height={el.height}
          rx={el.roundness === "round" ? 10 : 3}
          fill={fill === "none" ? "transparent" : fill}
          stroke={el.strokeColor === AUTO_COLOR ? "rgba(0,0,0,0.08)" : stroke}
          strokeWidth={el.strokeColor === AUTO_COLOR ? 1 : el.strokeWidth}
        />
      );
      break;
    case "ellipse":
      shape = (
        <ellipse cx={el.x + el.width / 2} cy={el.y + el.height / 2} rx={el.width / 2} ry={el.height / 2} {...common} />
      );
      break;
    case "diamond": {
      const cx = el.x + el.width / 2;
      const cy = el.y + el.height / 2;
      const pts = `${cx},${el.y} ${el.x + el.width},${cy} ${cx},${el.y + el.height} ${el.x},${cy}`;
      shape = <polygon points={pts} {...common} />;
      break;
    }
    case "arrow":
    case "line": {
      const pts = resolvePoints(el, map);
      const d = pts.map((p, i) => `${i === 0 ? "M" : "L"} ${p[0]} ${p[1]}`).join(" ");
      shape = (
        <>
          <path d={d} {...common} fill="none" />
          {el.type === "arrow" && pts.length >= 2 && (
            <path
              d={arrowHeadPath(pts[pts.length - 2], pts[pts.length - 1], el.strokeWidth)}
              {...common}
              strokeDasharray={undefined}
              fill="none"
            />
          )}
        </>
      );
      break;
    }
    case "freedraw":
      shape = <path d={freedrawPath(el.points ?? [])} {...common} fill="none" />;
      break;
    case "text":
      shape = null;
      break;
  }

  return (
    <g opacity={el.opacity / 100}>
      {shape}
      {!hideLabel && <Label el={el} map={map} />}
    </g>
  );
}

export function DiagramScene({
  elements,
  map,
  hiddenLabelId,
}: {
  elements: DiagramElement[];
  map: ElementMap;
  hiddenLabelId?: string | null;
}): React.JSX.Element {
  return (
    <>
      {elements.map((el) => (
        <ElementView key={el.id} el={el} map={map} hideLabel={el.id === hiddenLabelId} />
      ))}
    </>
  );
}
