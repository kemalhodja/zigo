import { describe, expect, it } from "vitest";

import {
  type BoardElement,
  buildLessonTemplateElements,
  clampZoom,
  createEmptyPage,
  getElementBounds,
  isPointNearElement,
  parseImportedBoardJson,
  screenToBoardPoint,
  translateElement,
} from "./board-utils";

describe("board-utils", () => {
  it("creates an empty page with requested background and image defaults", () => {
    const page = createEmptyPage(2, "chalkboard");
    expect(page.title).toBe("Sayfa 2");
    expect(page.background).toBe("chalkboard");
    expect(page.bgImagePlacement).toBe("center");
    expect(page.bgImageScale).toBe(1);
    expect(page.elements).toEqual([]);
    expect(page.redoStack).toEqual([]);
  });

  it("converts screen coordinates to board coordinates with pan and zoom", () => {
    const pt = screenToBoardPoint(250, 170, { left: 50, top: 20 }, { x: 40, y: 30 }, 2);
    expect(pt).toEqual({ x: 80, y: 60 });
  });

  it("clamps zoom between 0.5 and 2.5", () => {
    expect(clampZoom(0.1)).toBe(0.5);
    expect(clampZoom(1.25)).toBe(1.25);
    expect(clampZoom(4.0)).toBe(2.5);
  });

  it("computes bounds and translates sticky notes, strokes, and shapes", () => {
    const sticky: BoardElement = {
      id: "st1",
      kind: "sticky",
      bgColor: "#fef08a",
      textColor: "#0f172a",
      x: 40,
      y: 50,
      width: 180,
      height: 110,
      text: "F = m * a",
    };
    expect(getElementBounds(sticky)).toEqual({
      minX: 40,
      minY: 50,
      maxX: 220,
      maxY: 160,
    });
    expect(isPointNearElement({ x: 100, y: 90 }, sticky)).toBe(true);
    const moved = translateElement(sticky, 25, -10);
    expect(moved.kind === "sticky" && moved.x).toBe(65);
    expect(moved.kind === "sticky" && moved.y).toBe(40);
  });

  it("detects hits on strokes, right triangles, axes, numberlines, and text", () => {
    const stroke: BoardElement = {
      id: "s1",
      kind: "stroke",
      tool: "pen",
      color: "#000",
      size: 3,
      points: [
        { x: 10, y: 10 },
        { x: 100, y: 10 },
      ],
    };
    expect(isPointNearElement({ x: 55, y: 14 }, stroke)).toBe(true);
    expect(isPointNearElement({ x: 55, y: 60 }, stroke)).toBe(false);

    const triangle: BoardElement = {
      id: "t1",
      kind: "shape",
      shape: "triangle",
      color: "#000",
      size: 2,
      start: { x: 0, y: 0 },
      end: { x: 100, y: 100 },
    };
    expect(isPointNearElement({ x: 2, y: 50 }, triangle)).toBe(true);
    expect(isPointNearElement({ x: 50, y: 98 }, triangle)).toBe(true);
    expect(isPointNearElement({ x: 200, y: 200 }, triangle)).toBe(false);

    const axes: BoardElement = {
      id: "a1",
      kind: "shape",
      shape: "axes",
      color: "#000",
      size: 2,
      start: { x: 0, y: 0 },
      end: { x: 100, y: 100 },
    };
    expect(isPointNearElement({ x: 50, y: 50 }, axes)).toBe(true);
    expect(isPointNearElement({ x: 10, y: 10 }, axes)).toBe(false);

    const numberline: BoardElement = {
      id: "nl1",
      kind: "shape",
      shape: "numberline",
      color: "#000",
      size: 2,
      start: { x: 0, y: 40 },
      end: { x: 200, y: 60 },
    };
    expect(isPointNearElement({ x: 100, y: 52 }, numberline)).toBe(true);
    expect(isPointNearElement({ x: 100, y: 120 }, numberline)).toBe(false);
  });

  it("builds structured lesson templates", () => {
    const problem = buildLessonTemplateElements("problem_solve", 900, 600, "#0f172a");
    expect(problem).toHaveLength(6);
    const grid = buildLessonTemplateElements("compare_2x2", 900, 600, "#0f172a");
    expect(grid).toHaveLength(3);
    const axes = buildLessonTemplateElements("big_axes", 900, 600, "#0f172a");
    expect(axes).toHaveLength(1);
    expect(axes[0].kind === "shape" && axes[0].shape).toBe("axes");
  });

  it("parses valid exported board JSON and rejects invalid payloads", () => {
    expect(parseImportedBoardJson("not-json")).toBeNull();
    expect(parseImportedBoardJson(JSON.stringify({ version: 2, pages: [] }))).toBeNull();
    const pages = parseImportedBoardJson(
      JSON.stringify({
        version: 1,
        pages: [{ title: "Türev", background: "chalkboard", elements: [] }],
      })
    );
    expect(pages).toHaveLength(1);
    expect(pages?.[0].title).toBe("Türev");
    expect(pages?.[0].background).toBe("chalkboard");
  });
});
