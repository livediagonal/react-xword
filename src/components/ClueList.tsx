import React from "react";
import { ClueOrientation, CrosswordState } from "../types/crossword";
import {
  calculateClueNumbers,
  findClueStartCell,
  findFirstEmptyCellInClue,
  navigateToClueAndCell,
} from "../utils";

interface ClueListProps {
  orientation: ClueOrientation;
  crosswordState: CrosswordState;
  setCrosswordState: React.Dispatch<
    React.SetStateAction<CrosswordState | null>
  >;
}

/**
 * One column of the desktop clue list. Clicking a clue selects it and jumps to
 * its first unfilled cell, falling back to the clue's start when it is full.
 */
const ClueList = React.forwardRef<HTMLDivElement, ClueListProps>(
  ({ orientation, crosswordState, setCrosswordState }, ref) => {
    const heading = orientation === "across" ? "Across" : "Down";
    const clues = crosswordState.clues[heading];

    const selectClue = (clueNumber: number) => {
      const { grid, letters, rows, columns } = crosswordState;
      const clueNumbers = calculateClueNumbers(grid, rows, columns);

      const startCell = findClueStartCell(
        clueNumber,
        clueNumbers,
        rows,
        columns
      );
      const firstEmptyCell = findFirstEmptyCellInClue(
        clueNumber,
        orientation,
        grid,
        letters,
        clueNumbers,
        rows,
        columns
      );

      navigateToClueAndCell({
        clueNumber,
        orientation,
        cell: firstEmptyCell || startCell,
        crosswordState,
        setCrosswordState,
      });
    };

    return (
      <div className="solver-clue-section">
        <h3>{heading}</h3>
        <div className="solver-clue-list" ref={ref}>
          {Object.entries(clues).map(([number, text]) => {
            const clueNumber = parseInt(number);
            const isActive =
              crosswordState.activeClueNumber === clueNumber &&
              crosswordState.clueOrientation === orientation;

            return (
              <div
                key={`${orientation}-${number}`}
                id={`${orientation}-${number}`}
                className={`solver-clue-item ${isActive ? "active" : ""}`}
                onClick={(e) => {
                  e.preventDefault();
                  selectClue(clueNumber);
                }}
              >
                <span className="solver-clue-number">{number}.</span> {text}
              </div>
            );
          })}
        </div>
      </div>
    );
  }
);

ClueList.displayName = "ClueList";

export default ClueList;
