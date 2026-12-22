export type BoardTool =
  | "select"
  | "pen"
  | "fountain"
  | "highlighter"
  | "dashed"
  | "eraser"
  | "pan"
  | "line"
  | "arrow"
  | "double-arrow"
  | "rect"
  | "circle"
  | "triangle"
  | "axes"
  | "cube"
  | "venn"
  | "numberline"
  | "text"
  | "sticky"
  | "laser";

export type BoardBackground = "white" | "grid" | "dots" | "lined" | "chalkboard" | "dark";

export type BgImagePlacement = "center" | "top-left" | "top-right";

export type Point = { x: number; y: number };

export type BoardShapeKind =
  | "line"
  | "arrow"
  | "double-arrow"
  | "rect"
  | "circle"
  | "triangle"
  | "axes"
  | "cube"
  | "venn"
  | "numberline";

export type BoardElement =
  | {
      id: string;
      kind: "stroke";
      tool: "pen" | "fountain" | "highlighter" | "dashed";
      color: string;
      size: number;
      points: Point[];
    }
  | {
      id: string;
      kind: "shape";
      shape: BoardShapeKind;
      color: string;
      size: number;
      start: Point;
      end: Point;
    }
  | {
      id: string;
      kind: "text";
      color: string;
      fontSize: number;
      x: number;
      y: number;
      text: string;
    }
  | {
      id: string;
      kind: "sticky";
      bgColor: string;
      textColor: string;
      x: number;
      y: number;
      width: number;
      height: number;
      text: string;
    };

export type BoardPage = {
  id: string;
  title: string;
  background: BoardBackground;
  elements: BoardElement[];
  redoStack: BoardElement[];
  bgImage?: string | null;
  bgImagePlacement?: BgImagePlacement;
  bgImageScale?: number;
};

export function createEmptyPage(index: number, background: BoardBackground = "grid"): BoardPage {
  return {
    id: `page-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    title: `Sayfa ${index}`,
    background,
    elements: [],
    redoStack: [],
    bgImage: null,
    bgImagePlacement: "center",
    bgImageScale: 1,
  };
}

export function distanceToSegment(p: Point, a: Point, b: Point): number {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  if (dx === 0 && dy === 0) return Math.hypot(p.x - a.x, p.y - a.y);
  const t = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / (dx * dx + dy * dy)));
  return Math.hypot(p.x - (a.x + t * dx), p.y - (a.y + t * dy));
}

export function getElementBounds(el: BoardElement): {
  minX: number;
  minY: number;
  maxX: number;
  maxY: number;
} {
  if (el.kind === "stroke") {
    if (el.points.length === 0) return { minX: 0, minY: 0, maxX: 0, maxY: 0 };
    let minX = el.points[0].x;
    let maxX = el.points[0].x;
    let minY = el.points[0].y;
    let maxY = el.points[0].y;
    for (const pt of el.points) {
      if (pt.x < minX) minX = pt.x;
      if (pt.x > maxX) maxX = pt.x;
      if (pt.y < minY) minY = pt.y;
      if (pt.y > maxY) maxY = pt.y;
    }
    const pad = Math.max(6, el.size);
    return { minX: minX - pad, minY: minY - pad, maxX: maxX + pad, maxY: maxY + pad };
  }

  if (el.kind === "shape") {
    const pad = Math.max(6, el.size);
    return {
      minX: Math.min(el.start.x, el.end.x) - pad,
      minY: Math.min(el.start.y, el.end.y) - pad,
      maxX: Math.max(el.start.x, el.end.x) + pad,
      maxY: Math.max(el.start.y, el.end.y) + pad,
    };
  }

  if (el.kind === "sticky") {
    return {
      minX: el.x,
      minY: el.y,
      maxX: el.x + el.width,
      maxY: el.y + el.height,
    };
  }

  const lines = el.text.split("\n");
  const maxLen = Math.max(1, ...lines.map((l) => l.length));
  const approxWidth = Math.max(48, maxLen * (el.fontSize * 0.58));
  const approxHeight = lines.length * el.fontSize * 1.25;
  return {
    minX: el.x - 6,
    minY: el.y - el.fontSize,
    maxX: el.x + approxWidth + 6,
    maxY: el.y + approxHeight - el.fontSize * 0.4,
  };
}

export function translateElement(el: BoardElement, dx: number, dy: number): BoardElement {
  if (el.kind === "stroke") {
    return {
      ...el,
      points: el.points.map((pt) => ({ x: pt.x + dx, y: pt.y + dy })),
    };
  }
  if (el.kind === "shape") {
    return {
      ...el,
      start: { x: el.start.x + dx, y: el.start.y + dy },
      end: { x: el.end.x + dx, y: el.end.y + dy },
    };
  }
  return {
    ...el,
    x: el.x + dx,
    y: el.y + dy,
  };
}

export function isPointNearElement(p: Point, el: BoardElement, radius = 14): boolean {
  if (el.kind === "stroke") {
    const threshold = radius + el.size / 2;
    for (let i = 0; i < el.points.length; i++) {
      const curr = el.points[i];
      if (Math.hypot(p.x - curr.x, p.y - curr.y) <= threshold) return true;
      if (i > 0 && distanceToSegment(p, el.points[i - 1], curr) <= threshold) return true;
    }
    return false;
  }

  if (el.kind === "sticky") {
    return (
      p.x >= el.x - 4 &&
      p.x <= el.x + el.width + 4 &&
      p.y >= el.y - 4 &&
      p.y <= el.y + el.height + 4
    );
  }

  if (el.kind === "shape") {
    if (el.shape === "line" || el.shape === "arrow" || el.shape === "double-arrow") {
      return distanceToSegment(p, el.start, el.end) <= radius + el.size / 2;
    }
    const minX = Math.min(el.start.x, el.end.x) - radius;
    const maxX = Math.max(el.start.x, el.end.x) + radius;
    const minY = Math.min(el.start.y, el.end.y) - radius;
    const maxY = Math.max(el.start.y, el.end.y) + radius;
    if (p.x < minX || p.x > maxX || p.y < minY || p.y > maxY) return false;

    if (el.shape === "rect" || el.shape === "cube") {
      const left = Math.min(el.start.x, el.end.x);
      const right = Math.max(el.start.x, el.end.x);
      const top = Math.min(el.start.y, el.end.y);
      const bottom = Math.max(el.start.y, el.end.y);
      return (
        Math.abs(p.x - left) <= radius ||
        Math.abs(p.x - right) <= radius ||
        Math.abs(p.y - top) <= radius ||
        Math.abs(p.y - bottom) <= radius
      );
    }

    if (el.shape === "triangle") {
      const p1 = { x: el.start.x, y: el.start.y };
      const p2 = { x: el.start.x, y: el.end.y };
      const p3 = { x: el.end.x, y: el.end.y };
      return (
        distanceToSegment(p, p1, p2) <= radius + el.size / 2 ||
        distanceToSegment(p, p2, p3) <= radius + el.size / 2 ||
        distanceToSegment(p, p3, p1) <= radius + el.size / 2
      );
    }

    if (el.shape === "axes") {
      const cx = (el.start.x + el.end.x) / 2;
      const cy = (el.start.y + el.end.y) / 2;
      return (
        distanceToSegment(p, { x: el.start.x, y: cy }, { x: el.end.x, y: cy }) <= radius + el.size / 2 ||
        distanceToSegment(p, { x: cx, y: el.start.y }, { x: cx, y: el.end.y }) <= radius + el.size / 2
      );
    }

    if (el.shape === "numberline") {
      const cy = (el.start.y + el.end.y) / 2;
      return distanceToSegment(p, { x: el.start.x, y: cy }, { x: el.end.x, y: cy }) <= radius + el.size / 2;
    }

    if (el.shape === "venn") {
      return p.x >= minX && p.x <= maxX && p.y >= minY && p.y <= maxY;
    }

    const cx = (el.start.x + el.end.x) / 2;
    const cy = (el.start.y + el.end.y) / 2;
    const rx = Math.max(1, Math.abs(el.end.x - el.start.x) / 2);
    const ry = Math.max(1, Math.abs(el.end.y - el.start.y) / 2);
    const norm = Math.hypot((p.x - cx) / rx, (p.y - cy) / ry);
    return Math.abs(norm - 1) * Math.min(rx, ry) <= radius + 4;
  }

  if (el.kind === "text") {
    const b = getElementBounds(el);
    return p.x >= b.minX && p.x <= b.maxX && p.y >= b.minY && p.y <= b.maxY;
  }

  return false;
}

export function clampZoom(zoom: number): number {
  return Math.max(0.5, Math.min(2.5, Math.round(zoom * 100) / 100));
}

export function screenToBoardPoint(
  clientX: number,
  clientY: number,
  rect: { left: number; top: number },
  pan: Point,
  zoom: number
): Point {
  return {
    x: (clientX - rect.left - pan.x) / zoom,
    y: (clientY - rect.top - pan.y) / zoom,
  };
}

export type LessonTemplateId = "problem_solve" | "compare_2x2" | "big_axes";

export function buildLessonTemplateElements(
  template: LessonTemplateId,
  width: number,
  height: number,
  inkColor: string
): BoardElement[] {
  const w = Math.max(480, width);
  const h = Math.max(360, height);
  const ts = Date.now();

  if (template === "problem_solve") {
    const padX = 40;
    const colW = Math.round((w - padX * 3) * 0.36);
    const rightX = padX * 2 + colW;
    const rightW = w - rightX - padX;
    return [
      {
        id: `tpl-${ts}-1`,
        kind: "shape",
        shape: "rect",
        color: inkColor,
        size: 2,
        start: { x: padX, y: 36 },
        end: { x: padX + colW, y: Math.round(h * 0.48) },
      },
      {
        id: `tpl-${ts}-2`,
        kind: "text",
        color: "#2563eb",
        fontSize: 18,
        x: padX + 14,
        y: 64,
        text: "VERİLENLER:",
      },
      {
        id: `tpl-${ts}-3`,
        kind: "shape",
        shape: "rect",
        color: inkColor,
        size: 2,
        start: { x: padX, y: Math.round(h * 0.52) },
        end: { x: padX + colW, y: h - 36 },
      },
      {
        id: `tpl-${ts}-4`,
        kind: "text",
        color: "#dc2626",
        fontSize: 18,
        x: padX + 14,
        y: Math.round(h * 0.52) + 28,
        text: "İSTENEN:",
      },
      {
        id: `tpl-${ts}-5`,
        kind: "shape",
        shape: "rect",
        color: inkColor,
        size: 2,
        start: { x: rightX, y: 36 },
        end: { x: rightX + rightW, y: h - 36 },
      },
      {
        id: `tpl-${ts}-6`,
        kind: "text",
        color: "#16a34a",
        fontSize: 18,
        x: rightX + 14,
        y: 64,
        text: "ÇÖZÜM ADIMLARI:",
      },
    ];
  }

  if (template === "compare_2x2") {
    const left = 60;
    const right = w - 60;
    const top = 50;
    const bottom = h - 50;
    const midX = Math.round((left + right) / 2);
    const midY = Math.round((top + bottom) / 2);
    return [
      {
        id: `tpl-${ts}-1`,
        kind: "shape",
        shape: "rect",
        color: inkColor,
        size: 2.5,
        start: { x: left, y: top },
        end: { x: right, y: bottom },
      },
      {
        id: `tpl-${ts}-2`,
        kind: "shape",
        shape: "line",
        color: inkColor,
        size: 2,
        start: { x: midX, y: top },
        end: { x: midX, y: bottom },
      },
      {
        id: `tpl-${ts}-3`,
        kind: "shape",
        shape: "line",
        color: inkColor,
        size: 2,
        start: { x: left, y: midY },
        end: { x: right, y: midY },
      },
    ];
  }

  return [
    {
      id: `tpl-${ts}-1`,
      kind: "shape",
      shape: "axes",
      color: inkColor,
      size: 2.5,
      start: { x: Math.round(w * 0.15), y: Math.round(h * 0.12) },
      end: { x: Math.round(w * 0.85), y: Math.round(h * 0.88) },
    },
  ];
}

export function parseImportedBoardJson(raw: string): BoardPage[] | null {
  try {
    const parsed = JSON.parse(raw) as {
      version?: number;
      pages?: Array<Partial<BoardPage>>;
    };
    if (!parsed || parsed.version !== 1 || !Array.isArray(parsed.pages) || parsed.pages.length === 0) {
      return null;
    }
    return parsed.pages.map((p, idx) => ({
      id: typeof p.id === "string" && p.id ? p.id : `imported-${Date.now()}-${idx}`,
      title: typeof p.title === "string" && p.title ? p.title : `Sayfa ${idx + 1}`,
      background: p.background ?? "grid",
      elements: Array.isArray(p.elements) ? p.elements : [],
      redoStack: [],
      bgImage: typeof p.bgImage === "string" ? p.bgImage : null,
      bgImagePlacement: p.bgImagePlacement ?? "center",
      bgImageScale: typeof p.bgImageScale === "number" ? p.bgImageScale : 1,
    }));
  } catch {
    return null;
  }
}
