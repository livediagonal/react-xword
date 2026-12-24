import React, { useEffect, useLayoutEffect, useRef, useState } from "react";
import "../styles/tokens.css";
import "../styles/CrosswordGrid.css";
import type { Board, Cell } from "../core/board";
import { computeCellSize, MIN_CELL_SIZE } from "../core/gridSizing";

export interface CrosswordGridProps {
  board: Board;
  letters: string[][];
  /** The cell with the cursor. */
  cursor?: Cell | null;
  /** Cells of the active word, drawn highlighted. */
  highlight?: readonly Cell[];
  /** Check results per cell: true right, false wrong. */
  checks?: (boolean | undefined)[][] | null;
  /** Draws the grid as finished (read-only styling). Clicks still report. */
  completed?: boolean;
  onCellClick?: (cell: Cell) => void;
  /** Key presses on the grid. The grid itself changes nothing. */
  onKeyDown?: (e: React.KeyboardEvent) => void;
  /**
   * Keep DOM focus on the cursor cell. Turn this off while something else
   * should hold focus, such as a modal over the grid. Defaults to true.
   */
  autoFocus?: boolean;
}

const key = (r: number, c: number) => `${r},${c}`;

/**
 * A controlled crossword grid: it draws what it's given and reports clicks and
 * keys. Solving rules live in useCrossword; a builder can drive the same grid
 * with its own.
 */
export default function CrosswordGrid({
  board,
  letters,
  cursor = null,
  highlight = [],
  checks = null,
  completed = false,
  onCellClick,
  onKeyDown,
  autoFocus = true,
}: CrosswordGridProps) {
  const { rows, columns, blocks, numbers } = board;
  const gridRef = useRef<HTMLDivElement>(null);
  const wrapperRef = useRef<HTMLDivElement>(null);
  const [cellSize, setCellSize] = useState(MIN_CELL_SIZE);
  const highlighted = new Set(highlight.map(([r, c]) => key(r, c)));

  /*
   * Keep focus on the cursor cell, synchronously after each commit.
   *
   * This used to wait a frame plus a timeout, so keys pressed in that window
   * went to whatever had focus before: the first letters typed after Start were
   * lost, and fast typing overwrote letters. A layout effect runs before the
   * browser can deliver the next key. The lookup is scoped to this grid, so two
   * grids on one page don't steal each other's focus.
   */
  const cursorRow = cursor?.[0];
  const cursorCol = cursor?.[1];
  useLayoutEffect(() => {
    if (!autoFocus || cursorRow === undefined) return;
    const el = gridRef.current?.querySelector<HTMLElement>(
      `[data-row="${cursorRow}"][data-col="${cursorCol}"]`,
    );
    if (el && document.activeElement !== el) el.focus({ preventScroll: true });
  }, [cursorRow, cursorCol, autoFocus]);

  /*
   * Pick a whole-pixel cell size from the space the wrapper actually has.
   *
   * Measures the wrapper rather than the grid: the grid's own box is sized by
   * this result, so measuring it would be circular, and in the Farcaster mobile
   * webview it can collapse to zero height entirely. See computeCellSize.
   */
  useEffect(() => {
    const wrapper = wrapperRef.current;
    if (!wrapper) return;
    const update = () => {
      const rect = wrapper.getBoundingClientRect();
      setCellSize(
        computeCellSize({
          width: rect.width,
          height: rect.height,
          rows,
          columns,
        }),
      );
    };
    const observer = new ResizeObserver(update);
    observer.observe(wrapper);
    update();
    return () => observer.disconnect();
  }, [rows, columns]);

  /*
   * Touch: a tap selects, a drag doesn't. The browser fires a click after the
   * tap as well, which is swallowed so the cell isn't selected twice (selecting
   * the cursor cell again would flip the direction straight back).
   */
  const touch = useRef<{ x: number; y: number; moved: boolean } | null>(null);
  const swallowClick = useRef(false);

  const onTouchStart = (e: React.TouchEvent) => {
    const t = e.touches[0];
    touch.current = { x: t.clientX, y: t.clientY, moved: false };
  };
  const onTouchMove = (e: React.TouchEvent) => {
    e.preventDefault(); // the grid never scrolls the page
    const t = e.touches[0];
    const start = touch.current;
    if (
      start &&
      (Math.abs(t.clientX - start.x) > 10 || Math.abs(t.clientY - start.y) > 10)
    )
      start.moved = true;
  };
  const onTouchEnd = (cell: Cell) => {
    const start = touch.current;
    touch.current = null;
    if (start && !start.moved) {
      swallowClick.current = true;
      onCellClick?.(cell);
    }
  };

  const cellClass = (r: number, c: number) => {
    if (blocks[r][c]) return "crossword-cell black-cell";
    let cls = "crossword-cell";
    if (cursor && cursor[0] === r && cursor[1] === c) cls += " active-cell";
    else if (highlighted.has(key(r, c))) cls += " part-of-active-clue";
    const check = checks?.[r]?.[c];
    if (check !== undefined)
      cls += check ? " validated-cell" : " validated-cell incorrect";
    return cls;
  };

  return (
    <div className="crossword-wrapper" ref={wrapperRef}>
      <div
        ref={gridRef}
        className={`crossword-grid ${completed ? "disabled completed-puzzle" : ""}`}
      >
        <div
          className="grid-container"
          style={
            {
              gridTemplateColumns: `repeat(${columns}, ${cellSize}px)`,
              gridTemplateRows: `repeat(${rows}, ${cellSize}px)`,
              // Cell contents (letters, clue numbers) scale off this.
              "--xw-cell-size": `${cellSize}px`,
            } as React.CSSProperties
          }
        >
          {blocks.map((row, r) =>
            row.map((_, c) => (
              <div
                key={key(r, c)}
                className={cellClass(r, c)}
                style={{ width: cellSize, height: cellSize }}
                onClick={(e) => {
                  if (swallowClick.current) {
                    swallowClick.current = false;
                    return;
                  }
                  e.preventDefault();
                  onCellClick?.([r, c]);
                }}
                onTouchStart={onTouchStart}
                onTouchMove={onTouchMove}
                onTouchEnd={() => onTouchEnd([r, c])}
                tabIndex={blocks[r][c] ? -1 : 0}
                onKeyDown={onKeyDown}
                data-row={r}
                data-col={c}
                aria-readonly={completed}
                aria-label={`crossword cell ${r},${c}`}
              >
                {!blocks[r][c] && numbers[r][c] > 0 && (
                  <span className="cell-number">{numbers[r][c]}</span>
                )}
                {letters[r]?.[c]}
              </div>
            )),
          )}
        </div>
      </div>
    </div>
  );
}
