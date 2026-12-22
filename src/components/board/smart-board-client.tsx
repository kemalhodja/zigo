"use client";

import {
  ArrowLeftRight,
  ArrowRight,
  Axis3D,
  Box,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Circle,
  ClipboardCopy,
  Copy,
  Download,
  Eraser,
  EyeOff,
  Feather,
  FilePlus2,
  FolderOpen,
  Hand,
  Highlighter,
  ImagePlus,
  LayoutTemplate,
  Loader2,
  Maximize2,
  Minimize2,
  Minus,
  MoreHorizontal,
  MousePointer,
  MousePointer2,
  Pause,
  Pen,
  Play,
  Printer,
  Redo2,
  RotateCcw,
  Ruler,
  Save,
  Shapes,
  Sparkles,
  Square,
  StickyNote,
  Timer,
  Trash2,
  Triangle,
  Type,
  Undo2,
  Video,
  ZoomIn,
  ZoomOut,
} from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";

import {
  type BgImagePlacement,
  type BoardBackground,
  type BoardElement,
  type BoardPage,
  type BoardTool,
  buildLessonTemplateElements,
  clampZoom,
  createEmptyPage,
  getElementBounds,
  isPointNearElement,
  type LessonTemplateId,
  parseImportedBoardJson,
  type Point,
  screenToBoardPoint,
  translateElement,
} from "./board-utils";
import {
  formatBoardTimer,
  MAX_BOARD_VIDEO_SECONDS,
  useBoardVideoRecorder,
} from "./use-board-video-recorder";

type PersistedBoardState = {
  version: 1;
  activePageIndex: number;
  pages: Array<{
    id: string;
    title: string;
    background: BoardBackground;
    elements: BoardElement[];
    bgImage?: string | null;
    bgImagePlacement?: BgImagePlacement;
    bgImageScale?: number;
  }>;
};

const STORAGE_KEY = "zigo:smart_board:v1";

const COLOR_PALETTE = [
  { label: "Lacivert", value: "#0f172a" },
  { label: "Mavi", value: "#2563eb" },
  { label: "Kırmızı", value: "#dc2626" },
  { label: "Yeşil", value: "#16a34a" },
  { label: "Turuncu", value: "#ea580c" },
  { label: "Mor", value: "#7c3aed" },
  { label: "Beyaz (Tebeşir)", value: "#f8fafc" },
  { label: "Sarı (Tebeşir)", value: "#fde047" },
];

const MATH_SYMBOLS = [
  "π",
  "√",
  "Δ",
  "°",
  "²",
  "³",
  "α",
  "β",
  "θ",
  "≤",
  "≥",
  "≠",
  "≈",
  "±",
  "×",
  "÷",
  "∞",
  "∑",
  "∫",
  "∈",
  "∪",
  "∩",
  "→",
  "⇒",
];

const STICKY_THEMES = [
  { bg: "#fef08a", text: "#0f172a", label: "Sarı" },
  { bg: "#bfdbfe", text: "#0f172a", label: "Mavi" },
  { bg: "#bbf7d0", text: "#0f172a", label: "Yeşil" },
  { bg: "#fbcfe8", text: "#0f172a", label: "Pembe" },
];

const BACKGROUND_OPTIONS: Array<{ id: BoardBackground; label: string; swatch: string }> = [
  { id: "white", label: "Beyaz", swatch: "bg-white border-slate-300" },
  { id: "grid", label: "Kareli", swatch: "bg-slate-50 border-blue-300" },
  { id: "dots", label: "Noktalı", swatch: "bg-slate-50 border-indigo-300" },
  { id: "lined", label: "Çizgili", swatch: "bg-amber-50/40 border-amber-300" },
  { id: "chalkboard", label: "Sınıf Tahtası", swatch: "bg-[#143d2b] border-emerald-700" },
  { id: "dark", label: "Gece", swatch: "bg-slate-900 border-slate-700" },
];

function triggerHaptic(ms = 8) {
  if (typeof navigator !== "undefined" && typeof navigator.vibrate === "function") {
    try {
      navigator.vibrate(ms);
    } catch {
      // Ignore haptic errors on unsupported browsers
    }
  }
}

function drawBackground(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  bg: BoardBackground
) {
  const isDark = bg === "dark" || bg === "chalkboard";
  ctx.fillStyle =
    bg === "chalkboard" ? "#143d2b" : bg === "dark" ? "#0f172a" : "#ffffff";
  ctx.fillRect(0, 0, width, height);

  if (bg === "grid") {
    const step = 28;
    ctx.strokeStyle = "#e2e8f0";
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let x = 0; x <= width; x += step) {
      ctx.moveTo(x, 0);
      ctx.lineTo(x, height);
    }
    for (let y = 0; y <= height; y += step) {
      ctx.moveTo(0, y);
      ctx.lineTo(width, y);
    }
    ctx.stroke();
  } else if (bg === "dots") {
    const step = 24;
    ctx.fillStyle = "#cbd5e1";
    for (let x = step; x < width; x += step) {
      for (let y = step; y < height; y += step) {
        ctx.beginPath();
        ctx.arc(x, y, 1.3, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  } else if (bg === "lined") {
    const step = 34;
    ctx.strokeStyle = "#e2e8f0";
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let y = step; y < height; y += step) {
      ctx.moveTo(0, y);
      ctx.lineTo(width, y);
    }
    ctx.stroke();
    ctx.strokeStyle = "#fca5a5";
    ctx.beginPath();
    ctx.moveTo(64, 0);
    ctx.lineTo(64, height);
    ctx.stroke();
  } else if (isDark) {
    ctx.strokeStyle = bg === "chalkboard" ? "rgba(255,255,255,0.06)" : "rgba(148,163,184,0.08)";
    ctx.lineWidth = 1;
    const step = 36;
    ctx.beginPath();
    for (let x = step; x < width; x += step) {
      ctx.moveTo(x, 0);
      ctx.lineTo(x, height);
    }
    for (let y = step; y < height; y += step) {
      ctx.moveTo(0, y);
      ctx.lineTo(width, y);
    }
    ctx.stroke();
  }
}

function drawArrowHead(
  ctx: CanvasRenderingContext2D,
  from: Point,
  to: Point,
  size: number
) {
  const angle = Math.atan2(to.y - from.y, to.x - from.x);
  const headLen = Math.max(10, size * 3.5);
  ctx.beginPath();
  ctx.moveTo(to.x, to.y);
  ctx.lineTo(
    to.x - headLen * Math.cos(angle - Math.PI / 6),
    to.y - headLen * Math.sin(angle - Math.PI / 6)
  );
  ctx.moveTo(to.x, to.y);
  ctx.lineTo(
    to.x - headLen * Math.cos(angle + Math.PI / 6),
    to.y - headLen * Math.sin(angle + Math.PI / 6)
  );
  ctx.stroke();
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

function wrapLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number
): string[] {
  const paragraphs = text.split("\n");
  const out: string[] = [];
  for (const para of paragraphs) {
    const words = para.split(" ");
    let line = "";
    for (const word of words) {
      const test = line ? `${line} ${word}` : word;
      if (ctx.measureText(test).width > maxWidth && line) {
        out.push(line);
        line = word;
      } else {
        line = test;
      }
    }
    out.push(line);
  }
  return out;
}

function drawElement(ctx: CanvasRenderingContext2D, el: BoardElement, isSelected = false) {
  ctx.save();
  ctx.lineCap = "round";
  ctx.lineJoin = "round";

  if (el.kind === "stroke") {
    if (el.points.length === 0) {
      ctx.restore();
      return;
    }
    if (el.tool === "highlighter") {
      ctx.globalAlpha = 0.32;
      ctx.lineWidth = el.size * 3.5;
    } else if (el.tool === "dashed") {
      ctx.globalAlpha = 1;
      ctx.lineWidth = el.size;
      ctx.setLineDash([el.size * 2.5, el.size * 2]);
    } else {
      ctx.globalAlpha = 1;
      ctx.lineWidth = el.size;
    }
    ctx.strokeStyle = el.color;
    ctx.fillStyle = el.color;

    if (el.points.length === 1) {
      ctx.beginPath();
      ctx.arc(el.points[0].x, el.points[0].y, ctx.lineWidth / 2, 0, Math.PI * 2);
      ctx.fill();
    } else if (el.tool === "fountain") {
      // Speed-responsive calligraphy stroke for natural handwriting
      for (let i = 1; i < el.points.length; i++) {
        const p0 = el.points[i - 1];
        const p1 = el.points[i];
        const dist = Math.hypot(p1.x - p0.x, p1.y - p0.y);
        const factor = Math.max(0.55, Math.min(1.55, 1.45 - dist * 0.025));
        ctx.beginPath();
        ctx.lineWidth = el.size * factor;
        ctx.moveTo(p0.x, p0.y);
        ctx.lineTo(p1.x, p1.y);
        ctx.stroke();
      }
    } else {
      ctx.beginPath();
      ctx.moveTo(el.points[0].x, el.points[0].y);
      for (let i = 1; i < el.points.length - 1; i++) {
        const midX = (el.points[i].x + el.points[i + 1].x) / 2;
        const midY = (el.points[i].y + el.points[i + 1].y) / 2;
        ctx.quadraticCurveTo(el.points[i].x, el.points[i].y, midX, midY);
      }
      const last = el.points[el.points.length - 1];
      ctx.lineTo(last.x, last.y);
      ctx.stroke();
    }
  } else if (el.kind === "shape") {
    ctx.strokeStyle = el.color;
    ctx.lineWidth = el.size;
    const { start, end } = el;

    if (el.shape === "line") {
      ctx.beginPath();
      ctx.moveTo(start.x, start.y);
      ctx.lineTo(end.x, end.y);
      ctx.stroke();
    } else if (el.shape === "arrow") {
      ctx.beginPath();
      ctx.moveTo(start.x, start.y);
      ctx.lineTo(end.x, end.y);
      ctx.stroke();
      drawArrowHead(ctx, start, end, el.size);
    } else if (el.shape === "double-arrow") {
      ctx.beginPath();
      ctx.moveTo(start.x, start.y);
      ctx.lineTo(end.x, end.y);
      ctx.stroke();
      drawArrowHead(ctx, start, end, el.size);
      drawArrowHead(ctx, end, start, el.size);
    } else if (el.shape === "rect") {
      ctx.beginPath();
      ctx.strokeRect(start.x, start.y, end.x - start.x, end.y - start.y);
    } else if (el.shape === "circle") {
      const cx = (start.x + end.x) / 2;
      const cy = (start.y + end.y) / 2;
      const rx = Math.abs(end.x - start.x) / 2;
      const ry = Math.abs(end.y - start.y) / 2;
      ctx.beginPath();
      ctx.ellipse(cx, cy, Math.max(1, rx), Math.max(1, ry), 0, 0, Math.PI * 2);
      ctx.stroke();
    } else if (el.shape === "triangle") {
      ctx.beginPath();
      ctx.moveTo(start.x, start.y);
      ctx.lineTo(start.x, end.y);
      ctx.lineTo(end.x, end.y);
      ctx.closePath();
      ctx.stroke();

      const dx = end.x >= start.x ? 1 : -1;
      const dy = end.y >= start.y ? -1 : 1;
      const box = Math.min(16, Math.abs(end.x - start.x) * 0.25, Math.abs(end.y - start.y) * 0.25);
      if (box >= 5) {
        ctx.beginPath();
        ctx.moveTo(start.x, end.y + dy * box);
        ctx.lineTo(start.x + dx * box, end.y + dy * box);
        ctx.lineTo(start.x + dx * box, end.y);
        ctx.stroke();
      }
    } else if (el.shape === "axes") {
      const minX = Math.min(start.x, end.x);
      const maxX = Math.max(start.x, end.x);
      const minY = Math.min(start.y, end.y);
      const maxY = Math.max(start.y, end.y);
      const cx = (minX + maxX) / 2;
      const cy = (minY + maxY) / 2;

      ctx.beginPath();
      ctx.moveTo(minX, cy);
      ctx.lineTo(maxX, cy);
      ctx.stroke();
      drawArrowHead(ctx, { x: minX, y: cy }, { x: maxX, y: cy }, el.size * 0.85);

      ctx.beginPath();
      ctx.moveTo(cx, maxY);
      ctx.lineTo(cx, minY);
      ctx.stroke();
      drawArrowHead(ctx, { x: cx, y: maxY }, { x: cx, y: minY }, el.size * 0.85);

      const tickStep = 24;
      const tickLen = 4;
      ctx.beginPath();
      for (let x = cx + tickStep; x < maxX - 12; x += tickStep) {
        ctx.moveTo(x, cy - tickLen);
        ctx.lineTo(x, cy + tickLen);
      }
      for (let x = cx - tickStep; x > minX + 12; x -= tickStep) {
        ctx.moveTo(x, cy - tickLen);
        ctx.lineTo(x, cy + tickLen);
      }
      for (let y = cy + tickStep; y < maxY - 12; y += tickStep) {
        ctx.moveTo(cx - tickLen, y);
        ctx.lineTo(cx + tickLen, y);
      }
      for (let y = cy - tickStep; y > minY + 12; y -= tickStep) {
        ctx.moveTo(cx - tickLen, y);
        ctx.lineTo(cx + tickLen, y);
      }
      ctx.stroke();
    } else if (el.shape === "cube") {
      const left = Math.min(start.x, end.x);
      const top = Math.min(start.y, end.y);
      const w = Math.max(24, Math.abs(end.x - start.x));
      const h = Math.max(24, Math.abs(end.y - start.y));
      const offX = w * 0.28;
      const offY = h * 0.24;
      const fw = w - offX;
      const fh = h - offY;

      // Front face
      ctx.strokeRect(left, top + offY, fw, fh);
      // Back face (dashed hidden lines + solid visible edges)
      ctx.beginPath();
      ctx.moveTo(left, top + offY);
      ctx.lineTo(left + offX, top);
      ctx.lineTo(left + offX + fw, top);
      ctx.lineTo(left + fw, top + offY);
      ctx.moveTo(left + offX + fw, top);
      ctx.lineTo(left + offX + fw, top + fh);
      ctx.lineTo(left + fw, top + offY + fh);
      ctx.stroke();

      ctx.save();
      ctx.setLineDash([5, 5]);
      ctx.globalAlpha = 0.55;
      ctx.beginPath();
      ctx.moveTo(left + offX, top);
      ctx.lineTo(left + offX, top + fh);
      ctx.lineTo(left + offX + fw, top + fh);
      ctx.moveTo(left + offX, top + fh);
      ctx.lineTo(left, top + offY + fh);
      ctx.stroke();
      ctx.restore();
    } else if (el.shape === "venn") {
      const minX = Math.min(start.x, end.x);
      const maxX = Math.max(start.x, end.x);
      const minY = Math.min(start.y, end.y);
      const maxY = Math.max(start.y, end.y);
      const w = Math.max(40, maxX - minX);
      const h = Math.max(30, maxY - minY);
      const r = Math.min(w * 0.34, h * 0.48);
      const cy = (minY + maxY) / 2;
      const c1x = minX + w * 0.35;
      const c2x = minX + w * 0.65;

      ctx.beginPath();
      ctx.arc(c1x, cy, r, 0, Math.PI * 2);
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(c2x, cy, r, 0, Math.PI * 2);
      ctx.stroke();
    } else if (el.shape === "numberline") {
      const minX = Math.min(start.x, end.x);
      const maxX = Math.max(start.x, end.x);
      const cy = (start.y + end.y) / 2;
      const len = Math.max(40, maxX - minX);

      ctx.beginPath();
      ctx.moveTo(minX, cy);
      ctx.lineTo(minX + len, cy);
      ctx.stroke();
      drawArrowHead(ctx, { x: minX, y: cy }, { x: minX + len, y: cy }, el.size * 0.85);
      drawArrowHead(ctx, { x: minX + len, y: cy }, { x: minX, y: cy }, el.size * 0.85);

      const ticks = 6;
      const usable = len - 36;
      const startTick = minX + 18;
      ctx.font = `600 12px ui-sans-serif, system-ui, sans-serif`;
      ctx.fillStyle = el.color;
      ctx.textAlign = "center";
      for (let i = 0; i <= ticks; i++) {
        const tx = startTick + (usable * i) / ticks;
        ctx.beginPath();
        ctx.moveTo(tx, cy - 6);
        ctx.lineTo(tx, cy + 6);
        ctx.stroke();
        ctx.fillText(String(i - 3), tx, cy + 20);
      }
    }
  } else if (el.kind === "text") {
    ctx.fillStyle = el.color;
    ctx.font = `600 ${el.fontSize}px ui-sans-serif, system-ui, -apple-system, sans-serif`;
    const lines = el.text.split("\n");
    lines.forEach((line, idx) => {
      ctx.fillText(line, el.x, el.y + idx * (el.fontSize * 1.25));
    });
  } else if (el.kind === "sticky") {
    ctx.shadowColor = "rgba(15, 23, 42, 0.14)";
    ctx.shadowBlur = 14;
    ctx.shadowOffsetY = 4;
    ctx.fillStyle = el.bgColor;
    drawRoundedRect(ctx, el.x, el.y, el.width, el.height, 14);
    ctx.fill();

    ctx.shadowColor = "transparent";
    ctx.strokeStyle = "rgba(15, 23, 42, 0.12)";
    ctx.lineWidth = 1;
    ctx.stroke();

    ctx.fillStyle = el.textColor;
    ctx.font = "600 14px ui-sans-serif, system-ui, -apple-system, sans-serif";
    const lines = wrapLines(ctx, el.text, el.width - 24);
    lines.slice(0, 6).forEach((line, idx) => {
      ctx.fillText(line, el.x + 12, el.y + 26 + idx * 19);
    });
  }

  if (isSelected) {
    const b = getElementBounds(el);
    ctx.save();
    ctx.strokeStyle = "#2563eb";
    ctx.lineWidth = 1.5;
    ctx.setLineDash([6, 4]);
    ctx.strokeRect(b.minX, b.minY, b.maxX - b.minX, b.maxY - b.minY);
    ctx.restore();
  }

  ctx.restore();
}

export type SmartBoardBridgeActions = {
  capturePngBlob: () => Promise<Blob | null>;
  loadBackgroundImage: (url: string, placement?: BgImagePlacement) => Promise<void>;
  getCanvasElement: () => HTMLCanvasElement | null;
};

export type ActiveSolveQuestionInfo = {
  id: string;
  title: string;
  gradeLevel?: string | null;
  subject?: string | null;
  topic?: string | null;
};

type SmartBoardClientProps = {
  onRegisterActions?: (actions: SmartBoardBridgeActions) => void;
  activeSolveQuestion?: ActiveSolveQuestionInfo | null;
  onAutoSubmitVideoSolution?: (blob: Blob, durationSec: number) => Promise<void>;
  autoSubmittingSolution?: boolean;
};

export function SmartBoardClient({
  onRegisterActions,
  activeSolveQuestion = null,
  onAutoSubmitVideoSolution,
  autoSubmittingSolution = false,
}: SmartBoardClientProps = {}) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const jsonInputRef = useRef<HTMLInputElement | null>(null);
  const loadedImageRef = useRef<{ src: string; img: HTMLImageElement } | null>(null);
  const panDragStartRef = useRef<{ clientX: number; clientY: number; pan: Point } | null>(null);
  const selectDragRef = useRef<{ lastPt: Point; moved: boolean } | null>(null);
  const rulerDragRef = useRef<{ clientX: number; clientY: number; pos: Point } | null>(null);
  const spacePanPrevToolRef = useRef<BoardTool | null>(null);

  const [pages, setPages] = useState<BoardPage[]>(() => [createEmptyPage(1, "grid")]);
  const [activePageIndex, setActivePageIndex] = useState(0);
  const [hydrated, setHydrated] = useState(false);

  const [tool, setTool] = useState<BoardTool>("pen");
  const [showShapesMenu, setShowShapesMenu] = useState(false);
  const [showStyleMenu, setShowStyleMenu] = useState(false);
  const [showMoreMenu, setShowMoreMenu] = useState(false);
  const [color, setColor] = useState<string>("#2563eb");
  const [stickyThemeIndex, setStickyThemeIndex] = useState<number>(0);
  const [lineWidth, setLineWidth] = useState<number>(3);
  const [textFontSize, setTextFontSize] = useState<number>(22);
  const [zoom, setZoom] = useState<number>(1);
  const [pan, setPan] = useState<Point>({ x: 0, y: 0 });
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [copiedFeedback, setCopiedFeedback] = useState(false);
  const [recorderError, setRecorderError] = useState<string | null>(null);
  const [isDragOver, setIsDragOver] = useState(false);

  const {
    isRecording: isBoardRecording,
    isPaused: isBoardPaused,
    recordSeconds: boardRecordSeconds,
    startRecording: startBoardRecording,
    stopRecording: stopBoardRecording,
    pauseRecording: pauseBoardRecording,
    resumeRecording: resumeBoardRecording,
  } = useBoardVideoRecorder({
    onError: (msg) => setRecorderError(msg),
    onComplete: async ({ blob, durationSec }) => {
      setRecorderError(null);
      if (activeSolveQuestion && onAutoSubmitVideoSolution) {
        await onAutoSubmitVideoSolution(blob, durationSec);
        return;
      }
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `zigo-akilli-tahta-${Date.now()}.webm`;
      a.click();
      URL.revokeObjectURL(url);
    },
  });

  const [selectedElementId, setSelectedElementId] = useState<string | null>(null);
  const [draftElement, setDraftElement] = useState<BoardElement | null>(null);
  const [laserTrail, setLaserTrail] = useState<Array<{ x: number; y: number; ts: number }>>([]);
  const [isPointerDown, setIsPointerDown] = useState(false);

  // Classroom Reveal Curtain
  const [curtainOpen, setCurtainOpen] = useState(false);
  const [curtainPercent, setCurtainPercent] = useState(55);
  const [draggingCurtain, setDraggingCurtain] = useState(false);

  // Classroom Mini Timer
  const [timerVisible, setTimerVisible] = useState(false);
  const [timerSeconds, setTimerSeconds] = useState(120);
  const [timerRunning, setTimerRunning] = useState(false);

  // Interactive Geometry Ruler
  const [rulerOpen, setRulerOpen] = useState(false);
  const [rulerPos, setRulerPos] = useState<Point>({ x: 140, y: 240 });
  const [rulerAngle, setRulerAngle] = useState<number>(0);

  // Page rename
  const [editingTitle, setEditingTitle] = useState(false);
  const [titleDraft, setTitleDraft] = useState("");

  // Text or Sticky Note inline input (supports creating and double-click editing)
  const [pendingOverlay, setPendingOverlay] = useState<{
    kind: "text" | "sticky";
    editingElementId?: string;
    screenX: number;
    screenY: number;
    boardX: number;
    boardY: number;
    value: string;
  } | null>(null);

  const [clearedBackup, setClearedBackup] = useState<{
    pageId: string;
    elements: BoardElement[];
  } | null>(null);

  const activePage = pages[activePageIndex] ?? pages[0];

  // Hydrate from localStorage
  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as PersistedBoardState;
        if (parsed && parsed.version === 1 && Array.isArray(parsed.pages) && parsed.pages.length > 0) {
          setPages(
            parsed.pages.map((p) => ({
              ...p,
              bgImagePlacement: p.bgImagePlacement ?? "center",
              bgImageScale: p.bgImageScale ?? 1,
              redoStack: [],
            }))
          );
          setActivePageIndex(
            Math.max(0, Math.min(parsed.activePageIndex || 0, parsed.pages.length - 1))
          );
        }
      }
    } catch {
      // Fallback to default page
    } finally {
      setHydrated(true);
    }
  }, []);

  // Persist to localStorage
  useEffect(() => {
    if (!hydrated) return;
    try {
      const payload: PersistedBoardState = {
        version: 1,
        activePageIndex,
        pages: pages.map(
          ({ id, title, background, elements, bgImage, bgImagePlacement, bgImageScale }) => ({
            id,
            title,
            background,
            elements,
            bgImage: bgImage ?? null,
            bgImagePlacement: bgImagePlacement ?? "center",
            bgImageScale: bgImageScale ?? 1,
          })
        ),
      };
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
    } catch {
      // Ignore quota errors cleanly
    }
  }, [pages, activePageIndex, hydrated]);

  // Timer countdown
  useEffect(() => {
    if (!timerRunning || timerSeconds <= 0) return;
    const id = window.setInterval(() => {
      setTimerSeconds((prev) => {
        if (prev <= 1) {
          setTimerRunning(false);
          triggerHaptic(40);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [timerRunning, timerSeconds]);

  // Fade laser pointer trail smoothly
  useEffect(() => {
    if (laserTrail.length === 0) return;
    const timer = window.setInterval(() => {
      const cutoff = Date.now() - 650;
      setLaserTrail((prev) => prev.filter((pt) => pt.ts > cutoff));
    }, 45);
    return () => window.clearInterval(timer);
  }, [laserTrail.length]);

  const renderCanvas = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas || !activePage) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const rect = canvas.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) return;

    const dpr = window.devicePixelRatio || 1;
    const targetW = Math.round(rect.width * dpr);
    const targetH = Math.round(rect.height * dpr);
    if (canvas.width !== targetW || canvas.height !== targetH) {
      canvas.width = targetW;
      canvas.height = targetH;
    }

    ctx.save();
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    drawBackground(ctx, rect.width, rect.height, activePage.background);

    ctx.translate(pan.x, pan.y);
    ctx.scale(zoom, zoom);

    if (activePage.bgImage) {
      const cached = loadedImageRef.current;
      if (cached && cached.src === activePage.bgImage && cached.img.complete) {
        const img = cached.img;
        const placement = activePage.bgImagePlacement ?? "center";
        const customScale = activePage.bgImageScale ?? 1;
        const maxRatio = placement === "center" ? 0.84 : 0.44;
        const maxW = rect.width * maxRatio * customScale;
        const maxH = rect.height * maxRatio * customScale;
        const scale = Math.min(maxW / img.width, maxH / img.height, 1.4);
        const w = img.width * scale;
        const h = img.height * scale;
        const x =
          placement === "top-left"
            ? 24
            : placement === "top-right"
              ? Math.max(24, rect.width - w - 24)
              : (rect.width - w) / 2;
        const y = placement === "center" ? (rect.height - h) / 2 : 24;
        ctx.drawImage(img, x, y, w, h);
      } else {
        const img = new Image();
        img.onload = () => {
          loadedImageRef.current = { src: activePage.bgImage!, img };
          renderCanvas();
        };
        img.src = activePage.bgImage;
      }
    }

    for (const el of activePage.elements) {
      drawElement(ctx, el, el.id === selectedElementId);
    }
    if (draftElement) {
      drawElement(ctx, draftElement);
    }

    if (laserTrail.length > 1) {
      const now = Date.now();
      for (let i = 1; i < laserTrail.length; i++) {
        const prev = laserTrail[i - 1];
        const curr = laserTrail[i];
        const ageRatio = Math.max(0, 1 - (now - curr.ts) / 650);
        ctx.save();
        ctx.strokeStyle = `rgba(239, 68, 68, ${ageRatio.toFixed(2)})`;
        ctx.shadowColor = "#ef4444";
        ctx.shadowBlur = 12;
        ctx.lineWidth = (4 * ageRatio + 1.5) / zoom;
        ctx.lineCap = "round";
        ctx.beginPath();
        ctx.moveTo(prev.x, prev.y);
        ctx.lineTo(curr.x, curr.y);
        ctx.stroke();
        ctx.restore();
      }
    }

    ctx.restore();
  }, [activePage, draftElement, laserTrail, pan, zoom, selectedElementId]);

  useEffect(() => {
    renderCanvas();
  }, [renderCanvas]);

  useEffect(() => {
    const handleResize = () => renderCanvas();
    window.addEventListener("resize", handleResize);
    return () => window.removeEventListener("resize", handleResize);
  }, [renderCanvas]);

  const updateActivePage = useCallback(
    (updater: (page: BoardPage) => BoardPage) => {
      setPages((prev) =>
        prev.map((page, idx) => (idx === activePageIndex ? updater(page) : page))
      );
    },
    [activePageIndex]
  );

  const loadImageFile = useCallback(
    (file: File) => {
      if (!file.type.startsWith("image/")) return;
      const reader = new FileReader();
      reader.onload = () => {
        if (typeof reader.result === "string") {
          const dataUrl = reader.result;
          updateActivePage((page) => ({ ...page, bgImage: dataUrl }));
          triggerHaptic(12);
        }
      };
      reader.readAsDataURL(file);
    },
    [updateActivePage]
  );

  useEffect(() => {
    if (!onRegisterActions) return;
    onRegisterActions({
      getCanvasElement: () => canvasRef.current,
      capturePngBlob: () =>
        new Promise<Blob | null>((resolve) => {
          const canvas = canvasRef.current;
          if (!canvas) {
            resolve(null);
            return;
          }
          canvas.toBlob((blob) => resolve(blob), "image/png");
        }),
      loadBackgroundImage: async (url: string, placement: BgImagePlacement = "top-left") => {
        try {
          const response = await fetch(url);
          if (!response.ok) return;
          const blob = await response.blob();
          const dataUrl = await new Promise<string | null>((resolve) => {
            const reader = new FileReader();
            reader.onload = () => resolve(typeof reader.result === "string" ? reader.result : null);
            reader.onerror = () => resolve(null);
            reader.readAsDataURL(blob);
          });
          if (dataUrl) {
            updateActivePage((page) => ({
              ...page,
              bgImage: dataUrl,
              bgImagePlacement: placement,
              bgImageScale: 1,
            }));
            triggerHaptic(12);
          }
        } catch {
          // Ignore image load failures cleanly
        }
      },
    });
  }, [onRegisterActions, updateActivePage]);

  const handleUndo = useCallback(() => {
    triggerHaptic(8);
    setSelectedElementId(null);
    updateActivePage((page) => {
      if (page.elements.length === 0) return page;
      const last = page.elements[page.elements.length - 1];
      return {
        ...page,
        elements: page.elements.slice(0, -1),
        redoStack: [...page.redoStack, last],
      };
    });
  }, [updateActivePage]);

  const handleRedo = useCallback(() => {
    triggerHaptic(8);
    setSelectedElementId(null);
    updateActivePage((page) => {
      if (page.redoStack.length === 0) return page;
      const next = page.redoStack[page.redoStack.length - 1];
      return {
        ...page,
        elements: [...page.elements, next],
        redoStack: page.redoStack.slice(0, -1),
      };
    });
  }, [updateActivePage]);

  const handleDeleteSelected = useCallback(() => {
    if (!selectedElementId) return;
    triggerHaptic(10);
    updateActivePage((page) => ({
      ...page,
      elements: page.elements.filter((el) => el.id !== selectedElementId),
      redoStack: [],
    }));
    setSelectedElementId(null);
  }, [selectedElementId, updateActivePage]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (pendingOverlay || editingTitle) return;
      if (e.code === "Space" && !e.repeat && tool !== "pan") {
        e.preventDefault();
        spacePanPrevToolRef.current = tool;
        setTool("pan");
        return;
      }
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "z") {
        e.preventDefault();
        if (e.shiftKey) handleRedo();
        else handleUndo();
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "y") {
        e.preventDefault();
        handleRedo();
      } else if ((e.key === "Delete" || e.key === "Backspace") && selectedElementId) {
        e.preventDefault();
        handleDeleteSelected();
      } else if (!e.ctrlKey && !e.metaKey && !e.altKey) {
        const keyMap: Record<string, BoardTool> = {
          v: "select",
          p: "pen",
          h: "highlighter",
          e: "eraser",
          t: "text",
          n: "sticky",
          l: "laser",
        };
        const mapped = keyMap[e.key.toLowerCase()];
        if (mapped) {
          setTool(mapped);
          if (mapped !== "select") setSelectedElementId(null);
        }
      }
    };

    const handleKeyUp = (e: KeyboardEvent) => {
      if (e.code === "Space" && spacePanPrevToolRef.current) {
        setTool(spacePanPrevToolRef.current);
        spacePanPrevToolRef.current = null;
      }
    };

    const handlePaste = (e: ClipboardEvent) => {
      const items = e.clipboardData?.items;
      if (!items) return;
      for (const item of items) {
        if (item.type.startsWith("image/")) {
          const file = item.getAsFile();
          if (file) {
            loadImageFile(file);
            break;
          }
        }
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    window.addEventListener("keyup", handleKeyUp);
    window.addEventListener("paste", handlePaste);
    return () => {
      window.removeEventListener("keydown", handleKeyDown);
      window.removeEventListener("keyup", handleKeyUp);
      window.removeEventListener("paste", handlePaste);
    };
  }, [
    tool,
    handleUndo,
    handleRedo,
    handleDeleteSelected,
    selectedElementId,
    pendingOverlay,
    editingTitle,
    loadImageFile,
  ]);

  const getBoardPoint = (e: React.PointerEvent<HTMLCanvasElement>): Point => {
    const canvas = canvasRef.current!;
    const rect = canvas.getBoundingClientRect();
    return screenToBoardPoint(e.clientX, e.clientY, rect, pan, zoom);
  };

  const eraseAtPoint = (pt: Point) => {
    updateActivePage((page) => {
      const remaining = page.elements.filter((el) => !isPointNearElement(pt, el, 16 / zoom));
      if (remaining.length === page.elements.length) return page;
      return {
        ...page,
        elements: remaining,
        redoStack: [],
      };
    });
  };

  const commitPendingOverlay = () => {
    if (!pendingOverlay) return;
    const text = pendingOverlay.value.trim();
    if (text) {
      if (pendingOverlay.editingElementId) {
        updateActivePage((page) => ({
          ...page,
          elements: page.elements.map((el) =>
            el.id === pendingOverlay.editingElementId &&
            (el.kind === "text" || el.kind === "sticky")
              ? { ...el, text }
              : el
          ),
          redoStack: [],
        }));
      } else if (pendingOverlay.kind === "text") {
        const el: BoardElement = {
          id: `txt-${Date.now()}`,
          kind: "text",
          color,
          fontSize: textFontSize,
          x: pendingOverlay.boardX,
          y: pendingOverlay.boardY + 18,
          text,
        };
        updateActivePage((page) => ({
          ...page,
          elements: [...page.elements, el],
          redoStack: [],
        }));
      } else {
        const theme = STICKY_THEMES[stickyThemeIndex] ?? STICKY_THEMES[0];
        const el: BoardElement = {
          id: `sticky-${Date.now()}`,
          kind: "sticky",
          bgColor: theme.bg,
          textColor: theme.text,
          x: pendingOverlay.boardX,
          y: pendingOverlay.boardY,
          width: 210,
          height: 130,
          text,
        };
        updateActivePage((page) => ({
          ...page,
          elements: [...page.elements, el],
          redoStack: [],
        }));
      }
      triggerHaptic(8);
    }
    setPendingOverlay(null);
  };

  const handleCanvasDoubleClick = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas || !activePage) return;
    const rect = canvas.getBoundingClientRect();
    const pt = screenToBoardPoint(e.clientX, e.clientY, rect, pan, zoom);
    const hit = [...activePage.elements]
      .reverse()
      .find(
        (el) =>
          (el.kind === "text" || el.kind === "sticky") &&
          isPointNearElement(pt, el, 14 / zoom)
      );
    if (!hit || (hit.kind !== "text" && hit.kind !== "sticky")) return;
    setPendingOverlay({
      kind: hit.kind,
      editingElementId: hit.id,
      screenX: e.clientX - rect.left,
      screenY: e.clientY - rect.top,
      boardX: hit.x,
      boardY: hit.y,
      value: hit.text,
    });
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (pendingOverlay) {
      commitPendingOverlay();
      return;
    }

    e.currentTarget.setPointerCapture(e.pointerId);
    setIsPointerDown(true);
    setClearedBackup(null);

    if (tool === "pan") {
      panDragStartRef.current = { clientX: e.clientX, clientY: e.clientY, pan: { ...pan } };
      return;
    }

    const pt = getBoardPoint(e);

    if (tool === "select") {
      const hit = [...(activePage?.elements ?? [])]
        .reverse()
        .find((el) => isPointNearElement(pt, el, 16 / zoom));
      setSelectedElementId(hit ? hit.id : null);
      if (hit) {
        selectDragRef.current = { lastPt: pt, moved: false };
      } else {
        selectDragRef.current = null;
      }
      return;
    }

    setSelectedElementId(null);

    if (tool === "text" || tool === "sticky") {
      const rect = e.currentTarget.getBoundingClientRect();
      setPendingOverlay({
        kind: tool,
        screenX: e.clientX - rect.left,
        screenY: e.clientY - rect.top,
        boardX: pt.x,
        boardY: pt.y,
        value: "",
      });
      setIsPointerDown(false);
      return;
    }

    if (tool === "laser") {
      setLaserTrail([{ x: pt.x, y: pt.y, ts: Date.now() }]);
      return;
    }

    if (tool === "eraser") {
      eraseAtPoint(pt);
      return;
    }

    const id = `el-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    if (tool === "pen" || tool === "fountain" || tool === "highlighter" || tool === "dashed") {
      setDraftElement({
        id,
        kind: "stroke",
        tool,
        color,
        size: lineWidth,
        points: [pt],
      });
    } else {
      setDraftElement({
        id,
        kind: "shape",
        shape: tool,
        color,
        size: lineWidth,
        start: pt,
        end: pt,
      });
    }
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!isPointerDown) return;

    if (tool === "pan" && panDragStartRef.current) {
      const dx = e.clientX - panDragStartRef.current.clientX;
      const dy = e.clientY - panDragStartRef.current.clientY;
      setPan({
        x: panDragStartRef.current.pan.x + dx,
        y: panDragStartRef.current.pan.y + dy,
      });
      return;
    }

    const pt = getBoardPoint(e);

    if (tool === "select" && selectedElementId && selectDragRef.current) {
      const dx = pt.x - selectDragRef.current.lastPt.x;
      const dy = pt.y - selectDragRef.current.lastPt.y;
      if (Math.abs(dx) > 0.5 || Math.abs(dy) > 0.5) {
        selectDragRef.current.lastPt = pt;
        selectDragRef.current.moved = true;
        updateActivePage((page) => ({
          ...page,
          elements: page.elements.map((el) =>
            el.id === selectedElementId ? translateElement(el, dx, dy) : el
          ),
        }));
      }
      return;
    }

    if (tool === "laser") {
      setLaserTrail((prev) => [...prev.slice(-24), { x: pt.x, y: pt.y, ts: Date.now() }]);
      return;
    }

    if (tool === "eraser") {
      eraseAtPoint(pt);
      return;
    }

    setDraftElement((prev) => {
      if (!prev) return null;
      if (prev.kind === "stroke") {
        return { ...prev, points: [...prev.points, pt] };
      }
      if (prev.kind === "shape") {
        return { ...prev, end: pt };
      }
      return prev;
    });
  };

  const handlePointerUp = () => {
    if (!isPointerDown) return;
    setIsPointerDown(false);
    panDragStartRef.current = null;
    selectDragRef.current = null;

    if (draftElement) {
      updateActivePage((page) => ({
        ...page,
        elements: [...page.elements, draftElement],
        redoStack: [],
      }));
      setDraftElement(null);
    }
  };

  const handleWheel = (e: React.WheelEvent<HTMLCanvasElement>) => {
    if (!e.ctrlKey && !e.metaKey) return;
    e.preventDefault();
    const delta = e.deltaY < 0 ? 0.1 : -0.1;
    setZoom((z) => clampZoom(z + delta));
  };

  const handleClearPage = () => {
    if (!activePage || activePage.elements.length === 0) return;
    triggerHaptic(14);
    setSelectedElementId(null);
    setClearedBackup({
      pageId: activePage.id,
      elements: activePage.elements,
    });
    updateActivePage((page) => ({
      ...page,
      elements: [],
      redoStack: [],
    }));
  };

  const handleRestoreCleared = () => {
    if (!clearedBackup) return;
    triggerHaptic(10);
    setPages((prev) =>
      prev.map((page) =>
        page.id === clearedBackup.pageId
          ? { ...page, elements: clearedBackup.elements, redoStack: [] }
          : page
      )
    );
    setClearedBackup(null);
  };

  const handleBackgroundChange = (bg: BoardBackground) => {
    triggerHaptic(6);
    updateActivePage((page) => ({ ...page, background: bg }));
    if ((bg === "chalkboard" || bg === "dark") && color === "#0f172a") {
      setColor("#f8fafc");
    } else if (
      bg !== "chalkboard" &&
      bg !== "dark" &&
      (color === "#f8fafc" || color === "#fde047")
    ) {
      setColor("#0f172a");
    }
  };

  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) loadImageFile(file);
    e.target.value = "";
  };

  const handleDownloadPng = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    triggerHaptic(10);
    const link = document.createElement("a");
    link.download = `zigo-tahta-${activePageIndex + 1}.png`;
    link.href = canvas.toDataURL("image/png");
    link.click();
  };

  const handleCopyPng = async () => {
    const canvas = canvasRef.current;
    if (!canvas || typeof ClipboardItem === "undefined" || !navigator.clipboard?.write) {
      handleDownloadPng();
      return;
    }
    canvas.toBlob(async (blob) => {
      if (!blob) return;
      try {
        await navigator.clipboard.write([new ClipboardItem({ "image/png": blob })]);
        triggerHaptic(12);
        setCopiedFeedback(true);
        window.setTimeout(() => setCopiedFeedback(false), 2000);
      } catch {
        handleDownloadPng();
      }
    }, "image/png");
  };

  const handleAddPage = () => {
    triggerHaptic(8);
    setSelectedElementId(null);
    const nextBg = activePage?.background ?? "grid";
    setPages((prev) => [...prev, createEmptyPage(prev.length + 1, nextBg)]);
    setActivePageIndex(pages.length);
    setClearedBackup(null);
    setPan({ x: 0, y: 0 });
    setZoom(1);
  };

  const handleDuplicatePage = () => {
    if (!activePage) return;
    triggerHaptic(8);
    setSelectedElementId(null);
    const copy: BoardPage = {
      ...activePage,
      id: `page-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      title: `${activePage.title} (Kopya)`,
      elements: [...activePage.elements],
      redoStack: [],
    };
    setPages((prev) => [...prev, copy]);
    setActivePageIndex(pages.length);
  };

  const handleDeletePage = () => {
    if (pages.length <= 1) return;
    triggerHaptic(12);
    setSelectedElementId(null);
    setPages((prev) => prev.filter((_, idx) => idx !== activePageIndex));
    setActivePageIndex((idx) => Math.max(0, idx - 1));
    setClearedBackup(null);
  };

  const toggleFullscreen = () => {
    triggerHaptic(8);
    if (!document.fullscreenElement && containerRef.current) {
      containerRef.current.requestFullscreen().then(() => setIsFullscreen(true)).catch(() => {});
    } else if (document.fullscreenElement) {
      document.exitFullscreen().then(() => setIsFullscreen(false)).catch(() => {});
    }
  };

  useEffect(() => {
    const onFsChange = () => setIsFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener("fullscreenchange", onFsChange);
    return () => document.removeEventListener("fullscreenchange", onFsChange);
  }, []);

  const formatClock = (secs: number) => {
    const m = Math.floor(secs / 60);
    const s = secs % 60;
    return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
  };

  const writingTools: Array<{ id: BoardTool; label: string; icon: typeof Pen }> = [
    { id: "select", label: "Seç/Taşı", icon: MousePointer },
    { id: "pen", label: "Kalem", icon: Pen },
    { id: "fountain", label: "Dolma Kalem", icon: Feather },
    { id: "highlighter", label: "Fosforlu", icon: Highlighter },
    { id: "dashed", label: "Kesikli Kalem", icon: Minus },
    { id: "eraser", label: "Silgi", icon: Eraser },
    { id: "pan", label: "Kaydır", icon: Hand },
    { id: "text", label: "Metin", icon: Type },
    { id: "sticky", label: "Not Kartı", icon: StickyNote },
    { id: "laser", label: "Lazer", icon: MousePointer2 },
  ];

  const shapeTools: Array<{ id: BoardTool; label: string; icon: typeof Pen }> = [
    { id: "line", label: "Çizgi", icon: Minus },
    { id: "arrow", label: "Ok", icon: ArrowRight },
    { id: "double-arrow", label: "Çift Ok", icon: ArrowLeftRight },
    { id: "rect", label: "Kare", icon: Square },
    { id: "circle", label: "Daire", icon: Circle },
    { id: "triangle", label: "Dik Üçgen", icon: Triangle },
    { id: "axes", label: "Koordinat", icon: Axis3D },
    { id: "cube", label: "3B Küp", icon: Box },
    { id: "venn", label: "Venn", icon: Sparkles },
    { id: "numberline", label: "Sayı Doğrusu", icon: Ruler },
  ];

  const activeShapeTool = shapeTools.find((s) => s.id === tool);
  const closeAllMenus = () => {
    setShowShapesMenu(false);
    setShowStyleMenu(false);
    setShowMoreMenu(false);
  };

  return (
    <div
      ref={containerRef}
      className={`flex flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm print:h-auto print:border-0 print:shadow-none ${
        isFullscreen ? "h-screen w-screen rounded-none border-0" : "h-[calc(100vh-7.5rem)] min-h-[620px]"
      }`}
    >
      {/* Active Student Question Recording Bar (when teacher is solving a question on Akıllı Tahta) */}
      {(activeSolveQuestion || recorderError) && (
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-emerald-200 bg-emerald-50 px-3 py-2 print:hidden">
          {activeSolveQuestion ? (
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-black text-emerald-950">
                <span>🎯 Tahtada Çözülen Soru:</span>
                {activeSolveQuestion.gradeLevel && (
                  <span className="rounded bg-white px-1.5 py-0.5 text-[10px] text-indigo-700">
                    {activeSolveQuestion.gradeLevel}
                  </span>
                )}
                {activeSolveQuestion.subject && (
                  <span className="rounded bg-white px-1.5 py-0.5 text-[10px] text-blue-700">
                    {activeSolveQuestion.subject}
                  </span>
                )}
                {activeSolveQuestion.topic && (
                  <span className="rounded bg-white px-1.5 py-0.5 text-[10px] text-violet-700">
                    {activeSolveQuestion.topic}
                  </span>
                )}
              </div>
              <p className="truncate text-xs font-bold text-emerald-900">{activeSolveQuestion.title}</p>
              {recorderError && (
                <p className="mt-0.5 text-[11px] font-bold text-rose-700">{recorderError}</p>
              )}
            </div>
          ) : (
            <p className="text-xs font-bold text-rose-700">{recorderError}</p>
          )}

          {activeSolveQuestion && (
            <div className="flex items-center gap-2">
              {autoSubmittingSolution ? (
                <span className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-700 px-3 py-1.5 text-xs font-black text-white">
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  Çözüm öğrenciye gönderiliyor...
                </span>
              ) : isBoardRecording ? (
                <>
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-rose-100 px-2.5 py-1 text-xs font-black text-rose-700">
                    <span className={`h-2 w-2 rounded-full bg-rose-600 ${isBoardPaused ? "" : "animate-pulse"}`} />
                    {isBoardPaused ? "DURAKLATILDI" : "KAYIT"} {formatBoardTimer(boardRecordSeconds)} / {formatBoardTimer(MAX_BOARD_VIDEO_SECONDS)}
                  </span>
                  <button
                    type="button"
                    onClick={isBoardPaused ? resumeBoardRecording : pauseBoardRecording}
                    className="inline-flex items-center gap-1 rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-xs font-bold text-slate-800 hover:bg-slate-100"
                  >
                    {isBoardPaused ? <Play className="h-3 w-3" /> : <Pause className="h-3 w-3" />}
                    {isBoardPaused ? "Devam Et" : "Duraklat"}
                  </button>
                  <button
                    type="button"
                    onClick={stopBoardRecording}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-3.5 py-1.5 text-xs font-black text-white shadow-sm hover:bg-slate-800"
                  >
                    <Square className="h-3 w-3 fill-current" />
                    Kaydı Bitir ve Öğrenciye Gönder
                  </button>
                </>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    setRecorderError(null);
                    void startBoardRecording(canvasRef.current, "video");
                  }}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-rose-600 px-3.5 py-1.5 text-xs font-black text-white shadow-sm hover:bg-rose-700"
                >
                  <Video className="h-3.5 w-3.5" />
                  Video + Ses Kaydını Başlat
                </button>
              )}
            </div>
          )}
        </div>
      )}

      {/* Minimized Single-Row Top Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-1.5 border-b border-slate-200 bg-slate-50/95 px-2.5 py-1.5 backdrop-blur-sm print:hidden">
        {/* Left: Compact Writing Tools + Shapes Popover + Style Popover */}
        <div className="flex flex-wrap items-center gap-1">
          {writingTools.map(({ id, label, icon: Icon }) => {
            const active = tool === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => {
                  triggerHaptic(6);
                  closeAllMenus();
                  setTool(id);
                  if (id !== "select") setSelectedElementId(null);
                }}
                title={label}
                aria-label={label}
                className={`flex h-8 w-8 items-center justify-center rounded-lg transition ${
                  active
                    ? "bg-blue-600 text-white shadow-xs"
                    : "border border-slate-200/80 bg-white text-slate-700 hover:bg-slate-100"
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
              </button>
            );
          })}

          {/* Shapes Popover */}
          <div className="relative">
            <button
              type="button"
              onClick={() => {
                triggerHaptic(6);
                const next = !showShapesMenu;
                closeAllMenus();
                setShowShapesMenu(next);
              }}
              title="Geometri & Matematik Şekilleri"
              className={`flex h-8 items-center gap-1 rounded-lg border px-2 text-xs font-bold transition ${
                activeShapeTool || showShapesMenu
                  ? "border-blue-600 bg-blue-600 text-white shadow-xs"
                  : "border-slate-200/80 bg-white text-slate-700 hover:bg-slate-100"
              }`}
            >
              {activeShapeTool ? (
                <activeShapeTool.icon className="h-3.5 w-3.5" />
              ) : (
                <Shapes className="h-3.5 w-3.5" />
              )}
              <span className="hidden xl:inline">{activeShapeTool?.label ?? "Şekiller"}</span>
              <ChevronDown className="h-3 w-3 opacity-80" />
            </button>
            {showShapesMenu && (
              <div className="absolute left-0 top-9 z-40 grid w-64 grid-cols-2 gap-1 rounded-xl border border-slate-200 bg-white p-1.5 shadow-xl">
                {shapeTools.map(({ id, label, icon: Icon }) => (
                  <button
                    key={id}
                    type="button"
                    onClick={() => {
                      triggerHaptic(6);
                      setTool(id);
                      setSelectedElementId(null);
                      setShowShapesMenu(false);
                    }}
                    className={`flex items-center gap-2 rounded-lg px-2.5 py-1.5 text-left text-xs font-semibold transition ${
                      tool === id
                        ? "bg-blue-50 text-blue-700 font-bold"
                        : "text-slate-700 hover:bg-slate-100"
                    }`}
                  >
                    <Icon className="h-3.5 w-3.5 shrink-0" />
                    <span className="truncate">{label}</span>
                  </button>
                ))}
              </div>
            )}
          </div>

          <div className="mx-0.5 h-5 w-px bg-slate-200" />

          {/* Color, Stroke Width & Background Popover */}
          <div className="relative">
            <button
              type="button"
              onClick={() => {
                triggerHaptic(5);
                const next = !showStyleMenu;
                closeAllMenus();
                setShowStyleMenu(next);
              }}
              title="Renk, Kalınlık ve Tahta Zemini"
              className="flex h-8 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2 text-xs font-bold text-slate-700 hover:bg-slate-100"
            >
              <span
                className="h-3.5 w-3.5 rounded-full border border-slate-300"
                style={{
                  backgroundColor:
                    tool === "sticky"
                      ? STICKY_THEMES[stickyThemeIndex]?.bg
                      : color,
                }}
              />
              <span>{lineWidth}px</span>
              <ChevronDown className="h-3 w-3 text-slate-400" />
            </button>
            {showStyleMenu && (
              <div className="absolute left-0 top-9 z-40 w-64 space-y-2.5 rounded-xl border border-slate-200 bg-white p-3 shadow-xl">
                <div>
                  <p className="mb-1.5 text-[10px] font-black uppercase tracking-wider text-slate-400">
                    {tool === "sticky" ? "Not Kartı Rengi" : "Kalem Rengi"}
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    {tool === "sticky"
                      ? STICKY_THEMES.map((t, idx) => (
                          <button
                            key={t.label}
                            type="button"
                            onClick={() => setStickyThemeIndex(idx)}
                            title={t.label}
                            className={`h-6 w-6 rounded-md border transition ${
                              stickyThemeIndex === idx
                                ? "scale-110 ring-2 ring-blue-500 ring-offset-1"
                                : "border-slate-300"
                            }`}
                            style={{ backgroundColor: t.bg }}
                          />
                        ))
                      : COLOR_PALETTE.map((c) => (
                          <button
                            key={c.value}
                            type="button"
                            onClick={() => {
                              triggerHaptic(5);
                              setColor(c.value);
                              if (tool === "eraser" || tool === "laser" || tool === "pan" || tool === "select") {
                                setTool("pen");
                              }
                            }}
                            title={c.label}
                            aria-label={c.label}
                            className={`h-6 w-6 rounded-full border transition-transform ${
                              color === c.value
                                ? "scale-110 ring-2 ring-blue-500 ring-offset-1"
                                : "border-slate-300 hover:scale-105"
                            }`}
                            style={{ backgroundColor: c.value }}
                          />
                        ))}
                  </div>
                </div>

                <div>
                  <p className="mb-1.5 text-[10px] font-black uppercase tracking-wider text-slate-400">
                    Uç Kalınlığı
                  </p>
                  <div className="flex items-center gap-1.5">
                    {[1.5, 3, 5, 9].map((sz) => (
                      <button
                        key={sz}
                        type="button"
                        onClick={() => {
                          triggerHaptic(5);
                          setLineWidth(sz);
                        }}
                        title={`Kalınlık ${sz}px`}
                        className={`flex h-8 flex-1 items-center justify-center rounded-lg border text-[11px] font-bold transition ${
                          lineWidth === sz
                            ? "border-blue-600 bg-blue-50 text-blue-700"
                            : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
                        }`}
                      >
                        <span
                          className="rounded-full bg-current"
                          style={{ width: Math.min(12, sz + 3), height: Math.min(12, sz + 3) }}
                        />
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <p className="mb-1.5 text-[10px] font-black uppercase tracking-wider text-slate-400">
                    Tahta Zemini
                  </p>
                  <div className="grid grid-cols-3 gap-1">
                    {BACKGROUND_OPTIONS.map((bg) => (
                      <button
                        key={bg.id}
                        type="button"
                        onClick={() => handleBackgroundChange(bg.id)}
                        className={`flex items-center gap-1.5 rounded-lg border px-2 py-1 text-[11px] font-semibold transition ${
                          activePage?.background === bg.id
                            ? "border-blue-600 bg-blue-50 text-blue-700"
                            : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
                        }`}
                      >
                        <span className={`h-2.5 w-2.5 shrink-0 rounded-xs border ${bg.swatch}`} />
                        <span className="truncate">{bg.label}</span>
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Question Image Placement Controls (only when image is loaded) */}
          {activePage?.bgImage && (
            <div className="flex items-center gap-1 rounded-lg border border-indigo-200 bg-indigo-50/70 px-1.5 py-0.5 text-[11px]">
              <span className="hidden sm:inline font-semibold text-indigo-800">Soru:</span>
              {(
                [
                  { id: "center", label: "Orta" },
                  { id: "top-left", label: "Sol" },
                  { id: "top-right", label: "Sağ" },
                ] as const
              ).map((pos) => (
                <button
                  key={pos.id}
                  type="button"
                  onClick={() =>
                    updateActivePage((p) => ({ ...p, bgImagePlacement: pos.id }))
                  }
                  className={`rounded px-1.5 py-0.5 font-semibold transition ${
                    (activePage.bgImagePlacement ?? "center") === pos.id
                      ? "bg-indigo-600 text-white"
                      : "text-indigo-700 hover:bg-white"
                  }`}
                >
                  {pos.label}
                </button>
              ))}
              <button
                type="button"
                onClick={() =>
                  updateActivePage((p) => {
                    const nextScale =
                      (p.bgImageScale ?? 1) === 1
                        ? 0.65
                        : (p.bgImageScale ?? 1) < 1
                          ? 1.3
                          : 1;
                    return { ...p, bgImageScale: nextScale };
                  })
                }
                title="Soru görseli boyutunu değiştir"
                className="rounded px-1.5 py-0.5 font-semibold text-indigo-700 hover:bg-white"
              >
                {(activePage.bgImageScale ?? 1) < 1
                  ? "Küçük"
                  : (activePage.bgImageScale ?? 1) > 1
                    ? "Büyük"
                    : "Normal"}
              </button>
              <button
                type="button"
                onClick={() => updateActivePage((p) => ({ ...p, bgImage: null }))}
                title="Soru görselini kaldır"
                className="rounded px-1 py-0.5 font-bold text-rose-700 hover:bg-rose-100"
              >
                ×
              </button>
            </div>
          )}
        </div>

        {/* Right: Undo/Redo, Image, Record, More Menu, Fullscreen */}
        <div className="flex items-center gap-1">
          {selectedElementId && (
            <button
              type="button"
              onClick={handleDeleteSelected}
              className="flex h-8 items-center gap-1 rounded-lg bg-rose-600 px-2 text-xs font-semibold text-white shadow-xs hover:bg-rose-700"
            >
              <Trash2 className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Sil</span>
            </button>
          )}

          <button
            type="button"
            onClick={handleUndo}
            disabled={!activePage || activePage.elements.length === 0}
            title="Geri Al (Ctrl+Z)"
            aria-label="Geri Al"
            className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-700 transition hover:bg-slate-100 disabled:opacity-40"
          >
            <Undo2 className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={handleRedo}
            disabled={!activePage || activePage.redoStack.length === 0}
            title="İleri Al (Ctrl+Y)"
            aria-label="İleri Al"
            className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-700 transition hover:bg-slate-100 disabled:opacity-40"
          >
            <Redo2 className="h-3.5 w-3.5" />
          </button>

          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            className="hidden"
            onChange={handleImageUpload}
          />
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            title="Soru veya Görsel Ekle (Sürükle-bırak veya Ctrl+V)"
            className="flex h-8 items-center gap-1 rounded-lg border border-slate-200 bg-white px-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-100"
          >
            <ImagePlus className="h-3.5 w-3.5 text-indigo-600" />
            <span className="hidden md:inline">Görsel</span>
          </button>

          <button
            type="button"
            disabled={autoSubmittingSolution}
            onClick={() => {
              setRecorderError(null);
              if (isBoardRecording) {
                stopBoardRecording();
              } else {
                void startBoardRecording(canvasRef.current, "video");
              }
            }}
            title={
              isBoardRecording
                ? "Kaydı durdur"
                : "Akıllı Tahta Video + Ses Kaydını Başlat (max 120 sn)"
            }
            className={`flex h-8 items-center gap-1 rounded-lg px-2 text-xs font-bold transition ${
              isBoardRecording
                ? "bg-rose-600 text-white shadow-xs animate-pulse"
                : "border border-rose-200 bg-rose-50 text-rose-700 hover:bg-rose-100"
            }`}
          >
            {isBoardRecording ? (
              <>
                <Square className="h-3 w-3 fill-current" />
                <span>{formatBoardTimer(boardRecordSeconds)}</span>
              </>
            ) : (
              <>
                <Video className="h-3.5 w-3.5" />
                <span className="hidden lg:inline">Kayıt</span>
              </>
            )}
          </button>

          <input
            ref={jsonInputRef}
            type="file"
            accept=".json,.zigo.json,application/json"
            className="hidden"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (!file) return;
              const reader = new FileReader();
              reader.onload = () => {
                if (typeof reader.result === "string") {
                  const imported = parseImportedBoardJson(reader.result);
                  if (imported) {
                    setPages(imported);
                    setActivePageIndex(0);
                    setSelectedElementId(null);
                    triggerHaptic(12);
                  }
                }
              };
              reader.readAsText(file);
              e.target.value = "";
            }}
          />

          {/* More Tools & Export Popover */}
          <div className="relative">
            <button
              type="button"
              onClick={() => {
                triggerHaptic(5);
                const next = !showMoreMenu;
                closeAllMenus();
                setShowMoreMenu(next);
              }}
              title="Şablonlar, Cetvel, Zoom ve Dışa Aktar"
              aria-label="Diğer Tahta Araçları"
              className={`flex h-8 items-center gap-1 rounded-lg border px-2 text-xs font-bold transition ${
                showMoreMenu || curtainOpen || rulerOpen || timerVisible
                  ? "border-indigo-500 bg-indigo-50 text-indigo-700"
                  : "border-slate-200 bg-white text-slate-700 hover:bg-slate-100"
              }`}
            >
              <MoreHorizontal className="h-4 w-4" />
            </button>
            {showMoreMenu && (
              <div className="absolute right-0 top-9 z-40 w-64 space-y-2 rounded-xl border border-slate-200 bg-white p-2.5 shadow-xl">
                <div className="flex items-center justify-between rounded-lg border border-slate-200 bg-slate-50 px-2 py-1">
                  <span className="text-[11px] font-bold text-slate-600">Yakınlaştır</span>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => setZoom((z) => clampZoom(z - 0.15))}
                      className="rounded p-1 text-slate-600 hover:bg-white"
                      aria-label="Uzaklaştır"
                    >
                      <ZoomOut className="h-3.5 w-3.5" />
                    </button>
                    <span className="min-w-[38px] text-center text-[11px] font-black text-slate-700">
                      %{Math.round(zoom * 100)}
                    </span>
                    <button
                      type="button"
                      onClick={() => setZoom((z) => clampZoom(z + 0.15))}
                      className="rounded p-1 text-slate-600 hover:bg-white"
                      aria-label="Yakınlaştır"
                    >
                      <ZoomIn className="h-3.5 w-3.5" />
                    </button>
                    {(zoom !== 1 || pan.x !== 0 || pan.y !== 0) && (
                      <button
                        type="button"
                        onClick={() => {
                          setZoom(1);
                          setPan({ x: 0, y: 0 });
                        }}
                        className="rounded p-1 text-blue-600 hover:bg-white"
                        aria-label="Görünümü Sıfırla"
                      >
                        <RotateCcw className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-1">
                  <button
                    type="button"
                    onClick={() => {
                      triggerHaptic(8);
                      setRulerOpen((v) => !v);
                      setShowMoreMenu(false);
                    }}
                    className={`flex flex-col items-center gap-1 rounded-lg border py-1.5 text-[11px] font-semibold ${
                      rulerOpen ? "border-blue-500 bg-blue-50 text-blue-700" : "border-slate-200 text-slate-700 hover:bg-slate-50"
                    }`}
                  >
                    <Ruler className="h-3.5 w-3.5" />
                    Cetvel
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      triggerHaptic(8);
                      setCurtainOpen((v) => !v);
                      setShowMoreMenu(false);
                    }}
                    className={`flex flex-col items-center gap-1 rounded-lg border py-1.5 text-[11px] font-semibold ${
                      curtainOpen ? "border-slate-800 bg-slate-900 text-white" : "border-slate-200 text-slate-700 hover:bg-slate-50"
                    }`}
                  >
                    <EyeOff className="h-3.5 w-3.5" />
                    Perde
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      triggerHaptic(8);
                      setTimerVisible((v) => !v);
                      setShowMoreMenu(false);
                    }}
                    className={`flex flex-col items-center gap-1 rounded-lg border py-1.5 text-[11px] font-semibold ${
                      timerVisible ? "border-amber-500 bg-amber-50 text-amber-800" : "border-slate-200 text-slate-700 hover:bg-slate-50"
                    }`}
                  >
                    <Timer className="h-3.5 w-3.5" />
                    Kronometre
                  </button>
                </div>

                <div className="border-t border-slate-100 pt-2">
                  <p className="mb-1 px-1 text-[10px] font-black uppercase tracking-wider text-slate-400">
                    Hazır Şablon Ekle
                  </p>
                  {(
                    [
                      { id: "problem_solve", label: "Soru Çözüm Alanı (3 Kutu)" },
                      { id: "compare_2x2", label: "2×2 Karşılaştırma Tablosu" },
                      { id: "big_axes", label: "Büyük Koordinat Düzlemi" },
                    ] as Array<{ id: LessonTemplateId; label: string }>
                  ).map((tpl) => (
                    <button
                      key={tpl.id}
                      type="button"
                      onClick={() => {
                        const rect = canvasRef.current?.getBoundingClientRect();
                        const w = rect?.width || 900;
                        const h = rect?.height || 580;
                        const els = buildLessonTemplateElements(tpl.id, w, h, color);
                        updateActivePage((p) => ({
                          ...p,
                          elements: [...p.elements, ...els],
                          redoStack: [],
                        }));
                        setShowMoreMenu(false);
                        triggerHaptic(10);
                      }}
                      className="flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-left text-xs font-semibold text-slate-700 hover:bg-indigo-50 hover:text-indigo-700"
                    >
                      <LayoutTemplate className="h-3.5 w-3.5 text-indigo-600" />
                      {tpl.label}
                    </button>
                  ))}
                </div>

                <div className="grid grid-cols-2 gap-1 border-t border-slate-100 pt-2">
                  <button
                    type="button"
                    onClick={() => {
                      handleCopyPng();
                      setShowMoreMenu(false);
                    }}
                    className="flex items-center gap-1.5 rounded-lg border border-slate-200 px-2 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                  >
                    {copiedFeedback ? <Check className="h-3.5 w-3.5 text-emerald-600" /> : <ClipboardCopy className="h-3.5 w-3.5 text-indigo-600" />}
                    {copiedFeedback ? "Kopyalandı" : "Panoya Kopyala"}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      handleDownloadPng();
                      setShowMoreMenu(false);
                    }}
                    className="flex items-center gap-1.5 rounded-lg bg-emerald-600 px-2 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700"
                  >
                    <Download className="h-3.5 w-3.5" />
                    PNG İndir
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setShowMoreMenu(false);
                      window.print();
                    }}
                    className="flex items-center gap-1.5 rounded-lg border border-slate-200 px-2 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                  >
                    <Printer className="h-3.5 w-3.5" />
                    Yazdır / PDF
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      triggerHaptic(8);
                      const payload: PersistedBoardState = {
                        version: 1,
                        activePageIndex,
                        pages: pages.map(
                          ({ id, title, background, elements, bgImage, bgImagePlacement, bgImageScale }) => ({
                            id,
                            title,
                            background,
                            elements,
                            bgImage: bgImage ?? null,
                            bgImagePlacement: bgImagePlacement ?? "center",
                            bgImageScale: bgImageScale ?? 1,
                          })
                        ),
                      };
                      const blob = new Blob([JSON.stringify(payload, null, 2)], {
                        type: "application/json",
                      });
                      const url = URL.createObjectURL(blob);
                      const a = document.createElement("a");
                      a.href = url;
                      a.download = "zigo-ders-tahtasi.zigo.json";
                      a.click();
                      URL.revokeObjectURL(url);
                      setShowMoreMenu(false);
                    }}
                    className="flex items-center gap-1.5 rounded-lg border border-slate-200 px-2 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                  >
                    <Save className="h-3.5 w-3.5" />
                    Tahtayı Kaydet
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      jsonInputRef.current?.click();
                      setShowMoreMenu(false);
                    }}
                    className="flex items-center gap-1.5 rounded-lg border border-slate-200 px-2 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                  >
                    <FolderOpen className="h-3.5 w-3.5" />
                    Tahta Aç
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      handleClearPage();
                      setShowMoreMenu(false);
                    }}
                    className="flex items-center gap-1.5 rounded-lg border border-rose-200 bg-rose-50 px-2 py-1.5 text-xs font-semibold text-rose-700 hover:bg-rose-100"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    Temizle
                  </button>
                </div>
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={toggleFullscreen}
            title={isFullscreen ? "Tam Ekrandan Çık" : "Geniş Tam Ekran"}
            aria-label={isFullscreen ? "Tam Ekrandan Çık" : "Tam Ekran"}
            className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-700 transition hover:bg-slate-100"
          >
            {isFullscreen ? <Minimize2 className="h-3.5 w-3.5" /> : <Maximize2 className="h-3.5 w-3.5" />}
          </button>
        </div>
      </div>

      {/* Recovery Banner after Clear */}
      {clearedBackup && (
        <div className="flex items-center justify-between border-b border-amber-200 bg-amber-50 px-4 py-2 text-xs font-medium text-amber-900 print:hidden">
          <span>Tahta temizlendi. Yanlışlıkla sildiysen tek tıkla geri getirebilirsin.</span>
          <button
            type="button"
            onClick={handleRestoreCleared}
            className="rounded-lg bg-amber-600 px-3 py-1 font-bold text-white hover:bg-amber-700"
          >
            Çizimi Geri Al
          </button>
        </div>
      )}

      {/* Main Canvas Stage */}
      <div
        className={`relative flex-1 overflow-hidden touch-none ${
          isDragOver ? "ring-4 ring-inset ring-blue-400" : ""
        }`}
        onDragOver={(e) => {
          e.preventDefault();
          setIsDragOver(true);
        }}
        onDragLeave={() => setIsDragOver(false)}
        onDrop={(e) => {
          e.preventDefault();
          setIsDragOver(false);
          const file = e.dataTransfer.files?.[0];
          if (file) loadImageFile(file);
        }}
        onPointerMove={(e) => {
          if (rulerDragRef.current) {
            const dx = e.clientX - rulerDragRef.current.clientX;
            const dy = e.clientY - rulerDragRef.current.clientY;
            setRulerPos({
              x: rulerDragRef.current.pos.x + dx,
              y: rulerDragRef.current.pos.y + dy,
            });
          }
          if (!draggingCurtain || !e.currentTarget) return;
          const rect = e.currentTarget.getBoundingClientRect();
          const pct = Math.max(8, Math.min(96, ((e.clientY - rect.top) / rect.height) * 100));
          setCurtainPercent(pct);
        }}
        onPointerUp={() => {
          setDraggingCurtain(false);
          rulerDragRef.current = null;
        }}
      >
        <canvas
          ref={canvasRef}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerUp}
          onDoubleClick={handleCanvasDoubleClick}
          onWheel={handleWheel}
          className={`block h-full w-full ${
            tool === "pan"
              ? "cursor-grab active:cursor-grabbing"
              : tool === "select"
                ? "cursor-default"
                : tool === "text" || tool === "sticky"
                  ? "cursor-text"
                  : tool === "laser"
                    ? "cursor-pointer"
                    : "cursor-crosshair"
          }`}
        />

        {/* Floating Classroom Timer */}
        {timerVisible && (
          <div className="absolute right-4 top-4 z-20 flex items-center gap-2 rounded-2xl border border-slate-200 bg-white/95 px-3 py-2 shadow-lg backdrop-blur-md print:hidden">
            <Timer className={`h-4 w-4 ${timerSeconds === 0 ? "text-rose-600 animate-pulse" : "text-amber-600"}`} />
            <span className="font-mono text-base font-black text-slate-900">
              {formatClock(timerSeconds)}
            </span>
            <button
              type="button"
              onClick={() => setTimerRunning((r) => !r)}
              aria-label={timerRunning ? "Duraklat" : "Başlat"}
              className="rounded-lg bg-blue-600 p-1.5 text-white hover:bg-blue-700"
            >
              {timerRunning ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
            </button>
            <div className="flex items-center gap-1 text-[11px] font-bold">
              {[60, 120, 300].map((sec) => (
                <button
                  key={sec}
                  type="button"
                  onClick={() => {
                    setTimerRunning(false);
                    setTimerSeconds(sec);
                  }}
                  className="rounded-md border border-slate-200 bg-slate-50 px-1.5 py-0.5 text-slate-700 hover:bg-slate-100"
                >
                  {sec / 60}dk
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Draggable & Rotatable Geometry Ruler */}
        {rulerOpen && (
          <div
            onPointerDown={(e) => {
              e.stopPropagation();
              rulerDragRef.current = {
                clientX: e.clientX,
                clientY: e.clientY,
                pos: { ...rulerPos },
              };
            }}
            style={{
              left: rulerPos.x,
              top: rulerPos.y,
              transform: `rotate(${rulerAngle}deg)`,
            }}
            className="absolute z-10 w-80 cursor-move select-none rounded-lg border border-amber-400/80 bg-amber-100/75 px-2 py-2 shadow-md backdrop-blur-xs print:hidden"
          >
            <div className="flex items-center justify-between border-b border-amber-500/40 pb-1 text-[10px] font-bold text-amber-950">
              <span>Zigo Cetvel ({rulerAngle}°)</span>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onPointerDown={(e) => e.stopPropagation()}
                  onClick={() => setRulerAngle((a) => (a - 15) % 360)}
                  className="rounded bg-white/70 px-1.5 py-0.5 hover:bg-white"
                >
                  -15°
                </button>
                <button
                  type="button"
                  onPointerDown={(e) => e.stopPropagation()}
                  onClick={() => setRulerAngle(0)}
                  className="rounded bg-white/70 px-1.5 py-0.5 hover:bg-white"
                >
                  0°
                </button>
                <button
                  type="button"
                  onPointerDown={(e) => e.stopPropagation()}
                  onClick={() => setRulerAngle((a) => (a + 15) % 360)}
                  className="rounded bg-white/70 px-1.5 py-0.5 hover:bg-white"
                >
                  +15°
                </button>
              </div>
            </div>
            <div className="mt-1 flex justify-between px-1 text-[9px] font-bold text-amber-900">
              {Array.from({ length: 11 }, (_, i) => (
                <div key={i} className="flex flex-col items-center">
                  <span className="h-2.5 w-px bg-amber-900/70" />
                  <span>{i}</span>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Draggable Classroom Reveal Curtain */}
        {curtainOpen && (
          <div
            className="absolute inset-x-0 bottom-0 z-10 flex flex-col justify-between bg-slate-900/95 text-white shadow-2xl backdrop-blur-md transition-[top] duration-75 print:hidden"
            style={{ top: `${curtainPercent}%` }}
          >
            <button
              type="button"
              onPointerDown={(e) => {
                e.stopPropagation();
                setDraggingCurtain(true);
              }}
              className="flex w-full cursor-ns-resize items-center justify-center gap-2 border-b border-white/15 bg-slate-800 py-2 text-xs font-bold text-slate-200"
            >
              <span className="h-1.5 w-10 rounded-full bg-slate-400" />
              <span>Çözüm Perdesi (Yukarı / Aşağı Sürükle)</span>
            </button>
            <div className="flex flex-1 items-center justify-center text-sm font-medium text-slate-400">
              Adım adım göstermek için perdeyi aşağı kaydırın
            </div>
          </div>
        )}

        {/* Inline Text / Sticky Note Overlay */}
        {pendingOverlay && (
          <div
            className={`absolute z-20 flex flex-col gap-1.5 rounded-xl border p-2 shadow-lg backdrop-blur-sm ${
              pendingOverlay.kind === "sticky"
                ? "border-amber-300"
                : "border-blue-400 bg-white/95"
            }`}
            style={{
              left: Math.max(8, pendingOverlay.screenX),
              top: Math.max(8, pendingOverlay.screenY - 16),
              backgroundColor:
                pendingOverlay.kind === "sticky"
                  ? STICKY_THEMES[stickyThemeIndex]?.bg
                  : undefined,
            }}
          >
            {pendingOverlay.kind === "text" && (
              <div className="flex items-center justify-between gap-2 border-b border-slate-100 pb-1">
                <span className="text-[10px] font-bold text-slate-500">Yazı Boyutu (Shift+Enter: alt satır)</span>
                <div className="flex items-center gap-1">
                  {[
                    { size: 16, label: "S" },
                    { size: 22, label: "M" },
                    { size: 30, label: "L" },
                  ].map((opt) => (
                    <button
                      key={opt.size}
                      type="button"
                      onClick={() => setTextFontSize(opt.size)}
                      className={`rounded px-1.5 py-0.5 text-[10px] font-black ${
                        textFontSize === opt.size
                          ? "bg-blue-600 text-white"
                          : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>
            )}
            <textarea
              autoFocus
              rows={pendingOverlay.kind === "sticky" ? 3 : 2}
              value={pendingOverlay.value}
              onChange={(e) =>
                setPendingOverlay({ ...pendingOverlay, value: e.target.value })
              }
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.shiftKey) {
                  e.preventDefault();
                  commitPendingOverlay();
                }
                if (e.key === "Escape") setPendingOverlay(null);
              }}
              placeholder={
                pendingOverlay.kind === "sticky"
                  ? "Formül veya kural notu..."
                  : "Not veya denklem yaz..."
              }
              className="w-64 resize-none bg-transparent px-1.5 py-1 text-sm font-semibold text-slate-900 outline-none"
            />
            <div className="flex flex-wrap gap-1 border-t border-black/10 pt-1.5">
              {MATH_SYMBOLS.map((sym) => (
                <button
                  key={sym}
                  type="button"
                  onClick={() =>
                    setPendingOverlay({
                      ...pendingOverlay,
                      value: `${pendingOverlay.value}${sym}`,
                    })
                  }
                  className="rounded bg-black/5 px-1.5 py-0.5 text-xs font-bold text-slate-800 hover:bg-black/10"
                >
                  {sym}
                </button>
              ))}
            </div>
            <div className="flex justify-end gap-1">
              <button
                type="button"
                onClick={() => setPendingOverlay(null)}
                className="rounded-lg px-2 py-1 text-xs font-semibold text-slate-600 hover:bg-black/5"
              >
                İptal
              </button>
              <button
                type="button"
                onClick={commitPendingOverlay}
                className="rounded-lg bg-blue-600 px-2.5 py-1 text-xs font-semibold text-white hover:bg-blue-700"
              >
                Ekle
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Bottom Multi-Page & Status Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-600 print:hidden">
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            disabled={activePageIndex === 0}
            onClick={() => {
              triggerHaptic(6);
              setSelectedElementId(null);
              setActivePageIndex((i) => Math.max(0, i - 1));
            }}
            aria-label="Önceki Sayfa"
            className="rounded-lg border border-slate-200 bg-white p-1.5 hover:bg-slate-100 disabled:opacity-40"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>

          {editingTitle ? (
            <input
              autoFocus
              type="text"
              value={titleDraft}
              onChange={(e) => setTitleDraft(e.target.value)}
              onBlur={() => {
                if (titleDraft.trim()) {
                  updateActivePage((p) => ({ ...p, title: titleDraft.trim() }));
                }
                setEditingTitle(false);
              }}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  if (titleDraft.trim()) {
                    updateActivePage((p) => ({ ...p, title: titleDraft.trim() }));
                  }
                  setEditingTitle(false);
                }
              }}
              className="w-32 rounded-lg border border-blue-400 bg-white px-2 py-1 text-xs font-semibold text-slate-800 outline-none"
            />
          ) : (
            <button
              type="button"
              onClick={() => {
                setTitleDraft(activePage?.title ?? `Sayfa ${activePageIndex + 1}`);
                setEditingTitle(true);
              }}
              title="Sayfa adını düzenlemek için tıkla"
              className="rounded-lg px-2 py-1 font-semibold text-slate-800 hover:bg-slate-200/70"
            >
              {activePage?.title ?? `Sayfa ${activePageIndex + 1}`} ({activePageIndex + 1}/{pages.length})
            </button>
          )}

          <button
            type="button"
            disabled={activePageIndex >= pages.length - 1}
            onClick={() => {
              triggerHaptic(6);
              setSelectedElementId(null);
              setActivePageIndex((i) => Math.min(pages.length - 1, i + 1));
            }}
            aria-label="Sonraki Sayfa"
            className="rounded-lg border border-slate-200 bg-white p-1.5 hover:bg-slate-100 disabled:opacity-40"
          >
            <ChevronRight className="h-4 w-4" />
          </button>

          {pages.length > 1 && (
            <div className="hidden sm:flex items-center gap-1 px-1">
              {pages.map((pg, idx) => (
                <button
                  key={pg.id}
                  type="button"
                  onClick={() => {
                    triggerHaptic(5);
                    setSelectedElementId(null);
                    setActivePageIndex(idx);
                  }}
                  title={pg.title}
                  className={`h-6 min-w-[24px] rounded-md px-1.5 text-[11px] font-bold transition ${
                    idx === activePageIndex
                      ? "bg-blue-600 text-white shadow-xs"
                      : "border border-slate-200 bg-white text-slate-600 hover:bg-slate-100"
                  }`}
                >
                  {idx + 1}
                </button>
              ))}
            </div>
          )}

          <button
            type="button"
            onClick={handleAddPage}
            className="ml-1 flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 font-semibold text-slate-700 hover:bg-slate-100"
          >
            <FilePlus2 className="h-3.5 w-3.5 text-blue-600" />
            <span>Yeni Sayfa</span>
          </button>

          <button
            type="button"
            onClick={handleDuplicatePage}
            title="Bu sayfayı çoğalt"
            className="flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 font-semibold text-slate-700 hover:bg-slate-100"
          >
            <Copy className="h-3.5 w-3.5 text-slate-500" />
            <span className="hidden sm:inline">Çoğalt</span>
          </button>

          {pages.length > 1 && (
            <button
              type="button"
              onClick={handleDeletePage}
              title="Aktif sayfayı sil"
              className="flex items-center gap-1 rounded-lg border border-rose-200 bg-rose-50 px-2 py-1.5 font-semibold text-rose-700 hover:bg-rose-100"
            >
              <Trash2 className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Sil</span>
            </button>
          )}
        </div>

        <div className="flex items-center gap-2 text-[11px] text-slate-500">
          <Sparkles className="h-3.5 w-3.5 text-indigo-500" />
          <span>Otomatik kayıt · Seç/Taşı ile öğeleri sürükle · Ctrl+V ile soru yapıştır</span>
        </div>
      </div>
    </div>
  );
}
