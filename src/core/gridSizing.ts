/** Must match .grid-container in styles/CrosswordGrid.css. */
export const GRID_GAP = 1;
export const GRID_PADDING = 1;
export const GRID_BORDER = 3;
export const MIN_CELL_SIZE = 16;

export interface CellSizeInput {
  /** Measured width of .crossword-wrapper, in px. */
  width: number;
  /** Measured height of .crossword-wrapper, in px. */
  height: number;
  rows: number;
  columns: number;
}

/**
 * Whole-pixel cell size that fits a rows x columns grid into the measured box.
 *
 * Normally this is whichever axis binds first. The exception is the reason this
 * function exists: if the measured height is unusable — a collapsed ancestor, or
 * a measurement taken mid-layout — we size from width alone instead of honouring
 * it. A grid that overflows its container is a cosmetic problem; a grid scaled to
 * a collapsed height is invisible, which is what shipped and broke the app inside
 * the Farcaster mobile webview.
 */
export function computeCellSize({
  width,
  height,
  rows,
  columns,
}: CellSizeInput): number {
  if (rows <= 0 || columns <= 0) return MIN_CELL_SIZE;

  const chromeX = (columns - 1) * GRID_GAP + 2 * (GRID_PADDING + GRID_BORDER);
  const chromeY = (rows - 1) * GRID_GAP + 2 * (GRID_PADDING + GRID_BORDER);

  const fromWidth = (width - chromeX) / columns;
  const fromHeight = (height - chromeY) / rows;

  const fits =
    fromHeight >= MIN_CELL_SIZE ? Math.min(fromWidth, fromHeight) : fromWidth;

  return Math.max(MIN_CELL_SIZE, Math.floor(fits));
}
