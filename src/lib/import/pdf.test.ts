import { describe, expect, it } from "vitest";

import { pdfRenderScale } from "./pdf";

const DPI_SCALE = 150 / 72;
const MAX_RENDER_PIXELS = 12_000_000;

function pixelsAt(widthPt: number, heightPt: number): number {
  const scale = pdfRenderScale(widthPt, heightPt);
  return widthPt * scale * heightPt * scale;
}

describe("pdfRenderScale", () => {
  it("renders ordinary page sizes at the configured DPI", () => {
    expect(pdfRenderScale(595, 842)).toBe(DPI_SCALE); // A4
    expect(pdfRenderScale(612, 792)).toBe(DPI_SCALE); // US Letter
    expect(pdfRenderScale(842, 1191)).toBe(DPI_SCALE); // A3
    expect(pdfRenderScale(1191, 1684)).toBe(DPI_SCALE); // A2
  });

  it("caps an oversized page box at the pixel budget", () => {
    const scale = pdfRenderScale(14400, 14400);
    expect(scale).toBeLessThan(DPI_SCALE);
    expect(pixelsAt(14400, 14400)).toBeLessThanOrEqual(MAX_RENDER_PIXELS + 1);
  });

  it("keeps the budget for absurd, non-square and rotated boxes", () => {
    for (const [width, height] of [
      [100_000, 100_000],
      [500_000, 1],
      [842, 1191],
      [2000, 2000],
    ]) {
      expect(pixelsAt(width, height)).toBeLessThanOrEqual(MAX_RENDER_PIXELS + 1);
    }
  });

  it("shrinks as the page box grows", () => {
    expect(pdfRenderScale(3000, 3000)).toBeLessThan(pdfRenderScale(2000, 2000));
    expect(pdfRenderScale(2000, 2000)).toBeLessThan(DPI_SCALE);
  });

  it("returns 0 for boxes that cannot be rendered", () => {
    expect(pdfRenderScale(0, 842)).toBe(0);
    expect(pdfRenderScale(595, 0)).toBe(0);
    expect(pdfRenderScale(-595, -842)).toBe(0);
    expect(pdfRenderScale(Number.NaN, 842)).toBe(0);
    expect(pdfRenderScale(Number.POSITIVE_INFINITY, 842)).toBe(0);
  });
});
