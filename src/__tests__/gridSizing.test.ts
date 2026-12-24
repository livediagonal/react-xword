import { describe, it, expect } from "@jest/globals";
import { computeCellSize, MIN_CELL_SIZE } from "../gridSizing";

const MINI = { rows: 5, columns: 5 };

describe("computeCellSize", () => {
  it("sizes from height when height is the binding axis", () => {
    // 400 wide, 200 tall: height binds.
    const size = computeCellSize({ width: 400, height: 200, ...MINI });
    expect(size).toBe(Math.floor((200 - 4 - 8) / 5));
  });

  it("sizes from width when width is the binding axis", () => {
    const size = computeCellSize({ width: 200, height: 400, ...MINI });
    expect(size).toBe(Math.floor((200 - 4 - 8) / 5));
  });

  it("leaves room for gaps, padding and border", () => {
    const size = computeCellSize({ width: 400, height: 400, ...MINI });
    // 4 gaps of 1px, plus 1px padding and 3px border on each side.
    const rendered = size * 5 + 4 * 1 + 2 * 1 + 2 * 3;
    expect(rendered).toBeLessThanOrEqual(400);
  });

  /*
   * The regression this guards. Inside the Farcaster mobile webview the grid's
   * ancestors collapsed, the measured height came back ~0, and sizing honoured
   * it — the puzzle rendered a couple of pixels tall and was clipped away.
   */
  it("falls back to width when the measured height has collapsed", () => {
    const size = computeCellSize({ width: 390, height: 2, ...MINI });
    expect(size).toBe(Math.floor((390 - 4 - 8) / 5));
    expect(size).toBeGreaterThan(MIN_CELL_SIZE);
  });

  it("falls back to width when the box has not been laid out yet", () => {
    const size = computeCellSize({ width: 390, height: 0, ...MINI });
    expect(size).toBeGreaterThan(MIN_CELL_SIZE);
  });

  it("never returns less than the minimum cell size", () => {
    expect(computeCellSize({ width: 0, height: 0, ...MINI })).toBe(
      MIN_CELL_SIZE
    );
    expect(computeCellSize({ width: -50, height: -50, ...MINI })).toBe(
      MIN_CELL_SIZE
    );
  });

  it("handles non-square grids", () => {
    // 15 wide x 5 tall in a wide box: height still binds.
    const size = computeCellSize({
      width: 1000,
      height: 200,
      rows: 5,
      columns: 15,
    });
    expect(size).toBe(Math.floor((200 - 4 - 8) / 5));
  });

  it("is defensive about a degenerate grid", () => {
    expect(
      computeCellSize({ width: 300, height: 300, rows: 0, columns: 0 })
    ).toBe(MIN_CELL_SIZE);
  });
});
