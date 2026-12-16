import { centerOf } from "./geometry";
import { createElement, measureText, type DiagramElement, type ElementType, type Point } from "./model";

export type DiagramTemplateId = "blank" | "flowchart" | "sequence" | "kanban" | "retro";

const GREEN = "rgba(105, 219, 124, 0.35)";
const RED = "rgba(255, 135, 135, 0.35)";
const BLUE = "rgba(116, 192, 252, 0.35)";
const YELLOW = "rgba(255, 212, 59, 0.4)";
const COLUMN = "rgba(134, 142, 150, 0.12)";

function shape(
  type: ElementType,
  x: number,
  y: number,
  width: number,
  height: number,
  text: string,
  extra: Partial<DiagramElement> = {},
): DiagramElement {
  return createElement(type, { x, y, width, height, text, ...extra });
}

function connect(from: DiagramElement, to: DiagramElement, text?: string): DiagramElement {
  return createElement("arrow", {
    points: [centerOf(from), centerOf(to)],
    startBinding: from.id,
    endBinding: to.id,
    text,
    fontSize: 14,
  });
}

function freeText(x: number, y: number, text: string, fontSize: number): DiagramElement {
  const size = measureText(text, fontSize);
  return createElement("text", { x, y, width: size.width, height: size.height, text, fontSize });
}

function flowchart(): DiagramElement[] {
  const start = shape("ellipse", 200, 0, 160, 64, "Start", { backgroundColor: GREEN });
  const process = shape("rectangle", 180, 124, 200, 72, "Process step");
  const decision = shape("diamond", 190, 256, 180, 120, "Decision?", { backgroundColor: YELLOW });
  const action = shape("rectangle", 180, 436, 200, 72, "Do the thing");
  const end = shape("ellipse", 200, 568, 160, 64, "End", { backgroundColor: RED });
  const fix = shape("rectangle", 480, 280, 180, 72, "Fix the issue");
  return [
    start,
    process,
    decision,
    action,
    end,
    fix,
    connect(start, process),
    connect(process, decision),
    connect(decision, action, "Yes"),
    connect(decision, fix, "No"),
    connect(fix, process),
    connect(action, end),
  ];
}

function sequence(): DiagramElement[] {
  const names = ["User", "App", "Server"];
  const xs = [0, 260, 520];
  const width = 160;
  const lifelineEnd = 420;
  const elements: DiagramElement[] = [];
  const centers = xs.map((x) => x + width / 2);

  names.forEach((name, i) => {
    elements.push(shape("rectangle", xs[i], 0, width, 56, name, { backgroundColor: BLUE }));
    elements.push(
      createElement("line", {
        points: [
          [centers[i], 64],
          [centers[i], lifelineEnd],
        ],
        strokeStyle: "dashed",
        strokeWidth: 1,
      }),
    );
  });

  const messages: { from: number; to: number; y: number; text: string; reply?: boolean }[] = [
    { from: 0, to: 1, y: 120, text: '1. Click "Save"' },
    { from: 1, to: 2, y: 190, text: "2. POST /documents" },
    { from: 2, to: 1, y: 260, text: "3. 201 Created", reply: true },
    { from: 1, to: 0, y: 330, text: '4. Show "Saved"', reply: true },
  ];
  for (const msg of messages) {
    const dir = msg.to > msg.from ? 1 : -1;
    const a: Point = [centers[msg.from] + dir * 4, msg.y];
    const b: Point = [centers[msg.to] - dir * 4, msg.y];
    elements.push(
      createElement("arrow", {
        points: [a, b],
        text: msg.text,
        fontSize: 14,
        strokeStyle: msg.reply ? "dashed" : "solid",
      }),
    );
  }
  return elements;
}

function board(
  title: string | null,
  columns: { title: string; color: string; notes: string[]; sticky: string }[],
): DiagramElement[] {
  const colWidth = 240;
  const colGap = 24;
  const colHeight = 420;
  const elements: DiagramElement[] = [];
  if (title) elements.push(freeText(0, -64, title, 26));

  columns.forEach((col, i) => {
    const x = i * (colWidth + colGap);
    elements.push(
      shape("rectangle", x, 0, colWidth, colHeight, col.title, {
        backgroundColor: col.color,
        strokeWidth: 1,
        fontSize: 18,
        verticalAlign: "top",
      }),
    );
    col.notes.forEach((note, n) => {
      elements.push(shape("sticky", x + 16, 56 + n * 92, colWidth - 32, 76, note, { backgroundColor: col.sticky }));
    });
  });
  return elements;
}

function kanban(): DiagramElement[] {
  return board(null, [
    { title: "To do", color: COLUMN, sticky: "#fff3bf", notes: ["Write the spec", "Design mockups", "Set up CI"] },
    { title: "In progress", color: COLUMN, sticky: "#d0ebff", notes: ["Build the editor", "Review PR #12"] },
    { title: "Done", color: COLUMN, sticky: "#d3f9d8", notes: ["Kickoff meeting"] },
  ]);
}

function retro(): DiagramElement[] {
  return board("Sprint retrospective", [
    { title: "Went well", color: GREEN, sticky: "#fff3bf", notes: ["Shipped on time", "Great pairing sessions"] },
    { title: "To improve", color: RED, sticky: "#fff3bf", notes: ["Flaky tests", "Too many meetings"] },
    {
      title: "Action items",
      color: BLUE,
      sticky: "#fff3bf",
      notes: ["Fix flaky tests — owner?", "Try no-meeting Wednesdays"],
    },
  ]);
}

export const TEMPLATE_LIST: { id: DiagramTemplateId; label: string; build: () => DiagramElement[] }[] = [
  { id: "blank", label: "Blank", build: () => [] },
  { id: "flowchart", label: "Flowchart", build: flowchart },
  { id: "sequence", label: "Sequence diagram", build: sequence },
  { id: "kanban", label: "Kanban board", build: kanban },
  { id: "retro", label: "Retrospective", build: retro },
];
