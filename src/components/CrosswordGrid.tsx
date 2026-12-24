import React, { useRef, useEffect, useLayoutEffect, useState } from "react";
import { ClueOrientation, CrosswordState } from "../types/crossword";
import "../styles/tokens.css";
import "../styles/CrosswordGrid.css";
import {
  calculateClueNumbers,
  findNextWhiteCell,
  findClueNumberForCell,
  findWordStart,
  isPartOfActiveClue,
  findFirstValidCell,
  handleTabNavigation,
  handleShiftTabNavigation,
  withOrientation,
} from "../utils";
import { useCrosswordLetterHandler } from "../hooks/useCrosswordLetterHandler";
import { computeCellSize, MIN_CELL_SIZE } from "../gridSizing";

export interface CrosswordGridProps {
  crosswordState: CrosswordState;
  setCrosswordState: React.Dispatch<
    React.SetStateAction<CrosswordState | null>
  >;
  validatedCells?: (boolean | undefined)[][] | null;
  setValidatedCells?: React.Dispatch<
    React.SetStateAction<(boolean | undefined)[][] | null>
  >;
  disabled?: boolean;
  solution?: string[][] | null;
  onShowError?: () => void;
  onPuzzleComplete?: (completedGrid: (string | null)[][]) => void;
  /**
   * Keep DOM focus on the active cell. Turn this off while something else
   * should hold focus, such as a modal over the grid. Defaults to true.
   */
  autoFocus?: boolean;
}

const CrosswordGrid: React.FC<CrosswordGridProps> = ({
  crosswordState,
  setCrosswordState,
  validatedCells,
  setValidatedCells,
  disabled = false,
  solution = null,
  onShowError,
  onPuzzleComplete,
  autoFocus = true,
}) => {
  const gridRef = useRef<HTMLDivElement>(null);
  const wrapperRef = useRef<HTMLDivElement>(null);
  const [cellSize, setCellSize] = useState<number>(MIN_CELL_SIZE);

  // Use the centralized letter handling hook with actual solution and callbacks
  const { handleLetterChange } = useCrosswordLetterHandler({
    crosswordState,
    setCrosswordState,
    validatedCells: validatedCells || null,
    setValidatedCells: setValidatedCells || (() => {}),
    solution,
    onPuzzleComplete: onPuzzleComplete || (() => {}),
    onShowError: onShowError || (() => {}),
  });

  // Extract values from crosswordState for easier access
  const {
    rows,
    columns,
    grid,
    letters,
    clueOrientation,
    activeClueNumber,
    activeCell,
  } = crosswordState;

  const handleClueOrientationChange = (orientation: ClueOrientation) => {
    setCrosswordState(withOrientation(crosswordState, orientation));
  };

  // Internal implementation of handleCellClick
  const handleCellClick = (row: number, col: number) => {
    // Allow clicking to navigate even when disabled (just no editing)

    // Skip if the clicked cell is a black cell
    if (crosswordState.grid[row][col]) {
      return;
    }

    // Check if we're clicking the active cell
    const isActiveCell =
      crosswordState.activeCell &&
      crosswordState.activeCell[0] === row &&
      crosswordState.activeCell[1] === col;

    if (isActiveCell) {
      // Toggle between across and down
      const newOrientation =
        crosswordState.clueOrientation === "across" ? "down" : "across";
      handleClueOrientationChange(newOrientation);
      return;
    }

    // Find the starting cells for both horizontal and vertical words
    const [horizontalStartRow, horizontalStartCol] = findWordStart(
      crosswordState.grid,
      row,
      col,
      true
    );
    const [verticalStartRow, verticalStartCol] = findWordStart(
      crosswordState.grid,
      row,
      col,
      false
    );

    // Get the clue numbers for both starting cells
    const horizontalClueNumber =
      clueNumbers[horizontalStartRow][horizontalStartCol];
    const verticalClueNumber = clueNumbers[verticalStartRow][verticalStartCol];

    // Set the active cell to the clicked cell
    let newOrientation = crosswordState.clueOrientation;
    let newClueNumber: number | null = null;

    if (
      crosswordState.clueOrientation === "across" &&
      horizontalClueNumber > 0
    ) {
      newClueNumber = horizontalClueNumber;
    } else if (
      crosswordState.clueOrientation === "down" &&
      verticalClueNumber > 0
    ) {
      newClueNumber = verticalClueNumber;
    } else if (horizontalClueNumber > 0) {
      newOrientation = "across";
      newClueNumber = horizontalClueNumber;
    } else if (verticalClueNumber > 0) {
      newOrientation = "down";
      newClueNumber = verticalClueNumber;
    } else {
      newClueNumber = null;
    }

    setCrosswordState({
      ...crosswordState,
      activeCell: [row, col] as [number, number],
      clueOrientation: newOrientation,
      activeClueNumber: newClueNumber,
    });
  };

  // Internal implementation of navigateToClue
  const handleNavigateToClue = (
    clueNumber: number,
    orientation: ClueOrientation,
    cell: [number, number] | null
  ) => {
    // Create a new state with the updated clue number, orientation, and cell
    const newState: CrosswordState = {
      ...crosswordState,
      activeClueNumber: clueNumber,
      clueOrientation: orientation,
      activeCell: cell,
    };

    // Update the state directly
    setCrosswordState(newState);
  };

  const handleKeyDown = (
    e: React.KeyboardEvent,
    focusedRow: number,
    focusedCol: number
  ) => {
    /*
     * Act on the solver's cursor, not on whichever cell has DOM focus.
     *
     * Focus follows the cursor a frame late (see the focus effect below), so a
     * key pressed in that gap lands on the cell the cursor just left. Using the
     * focused cell's coordinates made fast typing overwrite the previous letter:
     * "ELI" typed quickly came out as "LI". The state is always current.
     */
    const [row, col] = activeCell ?? [focusedRow, focusedCol];
    /*
     * Disabled means read-only, not inert.
     *
     * A completed puzzle still lets you click around it to review answers —
     * see handleCellClick — and the keyboard has no business being stricter
     * than the mouse. This used to `return` for every key when disabled, which
     * meant Tab never reached its preventDefault below and the browser fell
     * back to raw DOM order: instead of cycling clues it crawled cell by cell,
     * black squares included.
     *
     * So only the keys that would change a letter are blocked. Everything
     * below this line navigates, and navigating a solved grid is fine.
     */
    const isEditingKey =
      (e.key.length === 1 && /^[a-zA-Z0-9\-/:;()$&@".,?!']$/.test(e.key)) ||
      e.key === "Backspace" ||
      e.key === "Delete";

    if (disabled && isEditingKey) return;

    // Handle letter, number, and symbol input
    if (e.key.length === 1 && /^[a-zA-Z0-9\-/:;()$&@".,?!']$/.test(e.key)) {
      e.preventDefault();
      handleLetterChange(row, col, e.key.toUpperCase());
    } else if (e.key === "Backspace" || e.key === "Delete") {
      e.preventDefault();
      handleLetterChange(row, col, "");
    } else if (e.key === "Tab") {
      e.preventDefault();

      /**
       * SMART TAB NAVIGATION
       *
       * Tab and Shift+Tab now use intelligent navigation that prioritizes clues with empty cells.
       * This ensures users always land on clues they can work on when the puzzle is incomplete.
       */
      if (e.shiftKey) {
        // Shift+Tab: Navigate to previous clue with empty cells
        handleShiftTabNavigation({
          crosswordState,
          setCrosswordState,
        });
      } else {
        // Tab: Navigate to next clue with empty cells
        handleTabNavigation({
          crosswordState,
          setCrosswordState,
        });
      }
    } else if (e.key === "ArrowLeft" || e.key === "ArrowRight") {
      e.preventDefault();

      // Check if we need to change orientation
      if (clueOrientation !== "across") {
        // If we're not in "across" mode, just change the orientation
        handleClueOrientationChange("across");
      } else {
        // If we're already in "across" mode, move to the next cell
        const nextCell = findNextWhiteCell(
          grid,
          row,
          col,
          e.key === "ArrowLeft" ? "left" : "right",
          rows,
          columns
        );

        if (nextCell) {
          const [nextRow, nextCol] = nextCell;

          // Find the clue number for the next cell in the "across" orientation
          const clueNumber = findClueNumberForCell(
            nextRow,
            nextCol,
            "across",
            grid,
            clueNumbers
          );

          if (clueNumber) {
            // Use handleNavigateToClue to update both orientation and active cell
            handleNavigateToClue(clueNumber, "across", nextCell);
          }
        } else {
          // If we can't move further in this direction, switch to the other orientation
          const newOrientation = "down";
          handleClueOrientationChange(newOrientation);
        }
      }
    } else if (e.key === "ArrowUp" || e.key === "ArrowDown") {
      e.preventDefault();

      // Check if we need to change orientation
      if (clueOrientation !== "down") {
        // If we're not in "down" mode, just change the orientation
        handleClueOrientationChange("down");
      } else {
        // If we're already in "down" mode, move to the next cell
        const nextCell = findNextWhiteCell(
          grid,
          row,
          col,
          e.key === "ArrowUp" ? "up" : "down",
          rows,
          columns
        );

        if (nextCell) {
          const [nextRow, nextCol] = nextCell;

          // Find the clue number for the next cell in the "down" orientation
          const clueNumber = findClueNumberForCell(
            nextRow,
            nextCol,
            "down",
            grid,
            clueNumbers
          );

          if (clueNumber) {
            // Use handleNavigateToClue to update both orientation and active cell
            handleNavigateToClue(clueNumber, "down", nextCell);
          }
        } else {
          // If we can't move further in this direction, switch to the other orientation
          const newOrientation = "across";
          handleClueOrientationChange(newOrientation);
        }
      }
    }
  };

  // Calculate clue numbers only once
  const clueNumbers = calculateClueNumbers(grid, rows, columns);

  // Handle touch events for mobile
  const startTouchRef = useRef<{ x: number; y: number } | null>(null);
  const lastTouchRef = useRef<{ x: number; y: number } | null>(null);
  const touchMoveCountRef = useRef<number>(0);

  // Add a flag to prevent double-firing on click after touch
  const ignoreNextClickRef = useRef(false);

  const handleTouchStart = (e: React.TouchEvent) => {
    const touch = e.touches[0];
    startTouchRef.current = { x: touch.clientX, y: touch.clientY };
    lastTouchRef.current = { x: touch.clientX, y: touch.clientY };
    touchMoveCountRef.current = 0;
  };

  const handleTouchMove = (e: React.TouchEvent) => {
    e.preventDefault(); // Keep this to prevent scrolling
    if (!startTouchRef.current) return;

    const touch = e.touches[0];
    lastTouchRef.current = { x: touch.clientX, y: touch.clientY };
    touchMoveCountRef.current++;
  };

  const handleTouchEnd = (row: number, col: number) => {
    if (disabled) return;
    if (!startTouchRef.current || !lastTouchRef.current) return;

    // Reset touch refs
    const startTouch = startTouchRef.current;
    const lastTouch = lastTouchRef.current;
    startTouchRef.current = null;
    lastTouchRef.current = null;

    // If the touch was essentially a tap (not much movement), treat as click
    const touchMoved =
      Math.abs(startTouch.x - lastTouch.x) > 10 ||
      Math.abs(startTouch.y - lastTouch.y) > 10;

    if (!touchMoved && touchMoveCountRef.current < 5) {
      ignoreNextClickRef.current = true; // Set flag to ignore next click
      handleCellClick(row, col);
    }
  };

  // Function to determine cell class
  const getCellClass = (row: number, col: number): string => {
    let className = "crossword-cell";

    // Add black cell class if the cell is black
    if (grid[row][col]) {
      return className + " black-cell";
    }

    // Add active cell class if this is the active cell
    if (activeCell && activeCell[0] === row && activeCell[1] === col) {
      className += " active-cell";
    }
    // Add part of active clue class if this cell is part of the active clue
    else if (
      activeClueNumber &&
      isPartOfActiveClue(
        row,
        col,
        activeClueNumber,
        clueOrientation,
        grid,
        clueNumbers,
        rows,
        columns
      )
    ) {
      className += " part-of-active-clue";
    }

    // Add validated class if this cell has been validated
    if (
      validatedCells &&
      validatedCells[row] &&
      validatedCells[row][col] !== undefined
    ) {
      className += " validated-cell";
      if (!validatedCells[row][col]) {
        className += " incorrect";
      }
    }

    return className;
  };

  // With no active cell yet, start on the first white cell.
  useEffect(() => {
    if (!activeCell) {
      const [row, col] = findFirstValidCell(grid);
      handleCellClick(row, col);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeCell, grid]);

  /*
   * Keep focus on the active cell, synchronously after each commit.
   *
   * This used to wait a frame plus a timeout (and the solver added another
   * 100ms after the splash), so keys pressed in that window went to whatever
   * had focus before: the first letters typed after Start were lost, and fast
   * typing overwrote letters. A layout effect runs before the browser can
   * deliver the next key. The lookup is scoped to this grid, so two solvers on
   * one page don't steal each other's focus.
   */
  useLayoutEffect(() => {
    if (!autoFocus || !activeCell) return;
    const [row, col] = activeCell;
    const el = gridRef.current?.querySelector<HTMLElement>(
      `[data-row="${row}"][data-col="${col}"]`
    );
    if (el && document.activeElement !== el) el.focus({ preventScroll: true });
  }, [activeCell, autoFocus]);

  /*
   * Pick a whole-pixel cell size from the space the wrapper actually has.
   *
   * Measures the wrapper rather than the grid: the grid's own box is sized by
   * this result, so measuring it would be circular, and in the Farcaster mobile
   * webview it can collapse to zero height entirely.
   *
   * If the measured height comes back unusable — a collapsed ancestor, a
   * mid-layout observation — we size from width alone. An oversized grid is a
   * cosmetic problem; one scaled to a collapsed height is invisible.
   */
  useEffect(() => {
    function updateSize() {
      const wrapper = wrapperRef.current;
      if (!wrapper) return;

      const rect = wrapper.getBoundingClientRect();

      setCellSize(
        computeCellSize({
          width: rect.width,
          height: rect.height,
          rows,
          columns,
        })
      );
    }

    const resizeObserver = new ResizeObserver(updateSize);
    if (wrapperRef.current) {
      resizeObserver.observe(wrapperRef.current);
    }

    updateSize();

    return () => resizeObserver.disconnect();
  }, [rows, columns]);

  // Function to handle cell click is now defined earlier in the component

  return (
    <div className="crossword-wrapper" ref={wrapperRef}>
      <div
        ref={gridRef}
        className={`crossword-grid ${disabled ? "disabled completed-puzzle" : ""}`}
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
          {Array.from({ length: rows }, (_, row) =>
            Array.from({ length: columns }, (_, col) => {
              const cellClass = getCellClass(row, col);
              const letter = letters[row][col];
              const number = clueNumbers[row][col];

              return (
                <div
                  key={`${row}-${col}`}
                  className={cellClass}
                  style={{ width: cellSize, height: cellSize }}
                  onClick={(e) => {
                    if (ignoreNextClickRef.current) {
                      ignoreNextClickRef.current = false;
                      return;
                    }
                    e.preventDefault();
                    handleCellClick(row, col);
                  }}
                  onTouchStart={handleTouchStart}
                  onTouchMove={handleTouchMove}
                  onTouchEnd={() => handleTouchEnd(row, col)}
                  tabIndex={0}
                  onKeyDown={(e) => handleKeyDown(e, row, col)}
                  data-row={row}
                  data-col={col}
                  aria-readonly={disabled}
                  aria-label={`crossword cell ${row},${col}`}
                >
                  {!grid[row][col] && number > 0 && (
                    <span className="cell-number">{number}</span>
                  )}
                  {letter}
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
};

export default CrosswordGrid;
