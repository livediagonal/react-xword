import { describe, it, expect } from "@jest/globals";
import { decideLetterAdvance, processLetterChange } from "../utils";

/**
 * A 1x5 open row, so "the word" is the whole row and the last cell is [0, 4].
 * That keeps these focused on *when* the cursor advances rather than on grid
 * geometry, which navigation.test.ts already covers.
 */
const ROW_GRID: boolean[][] = [[false, false, false, false, false]];
const ROWS = 1;
const COLUMNS = 5;

const lettersFrom = (word: string): string[][] => [
  word.split("").map((c) => (c === "." ? "" : c)),
];

const advance = (
  after: string,
  col: number,
  wasEmpty: boolean,
  grid = ROW_GRID,
  rows = ROWS,
  columns = COLUMNS
) =>
  decideLetterAdvance({
    grid,
    letters: lettersFrom(after),
    row: 0,
    col,
    orientation: "across",
    rows,
    columns,
    wasEmpty,
  });

describe("decideLetterAdvance", () => {
  it("jumps to the next clue when the keystroke completes the word", () => {
    // "CAT.." -> filled the last blank at col 4
    expect(advance("CATER", 4, true)).toEqual({ kind: "clue" });
  });

  it("jumps to the next clue when the completing letter is mid-word", () => {
    // "CA.ER" -> typed the E at col 2, word is now full
    expect(advance("CATER", 2, true)).toEqual({ kind: "clue" });
  });

  it("skips ahead to the next blank when filling a gap", () => {
    // "C.T.R", typed C at col 0; next blank is col 1
    expect(advance("C.T.R", 0, true)).toEqual({ kind: "cell", cell: [0, 1] });
  });

  it("wraps to an earlier blank when there is none after the cursor", () => {
    // ".ATER" with the cursor at col 4; the only blank is back at col 0
    expect(advance(".ATER", 4, true)).toEqual({ kind: "cell", cell: [0, 0] });
  });

  it("steps one cell when overwriting a letter mid-word", () => {
    expect(advance("CATER", 1, false)).toEqual({ kind: "cell", cell: [0, 2] });
  });

  /*
   * The reported bug: editing the final tile of a piece of fill left the cursor
   * sitting on it instead of moving on.
   */
  it("jumps to the next clue when overwriting the last cell of a full word", () => {
    expect(advance("CATER", 4, false)).toEqual({ kind: "clue" });
  });

  it("wraps to the remaining blank when overwriting the last cell of an incomplete word", () => {
    expect(advance("CA.ER", 4, false)).toEqual({ kind: "cell", cell: [0, 2] });
  });

  it("stays put when the cursor is on the last cell and nothing is left to fill", () => {
    // Single-cell word: complete, but with no other clue this resolves to "clue"
    // and processLetterChange leaves the cursor alone when no clue has blanks.
    const singleCell = advance("A", 0, false, [[false]], 1, 1);
    expect(singleCell).toEqual({ kind: "clue" });
  });
});

describe("processLetterChange advance integration", () => {
  const base = {
    grid: ROW_GRID,
    validatedCells: null,
    activeClueNumber: 1,
    clueOrientation: "across" as const,
    rows: ROWS,
    columns: COLUMNS,
  };

  it("leaves the cursor alone when the word is full and no clue has blanks", () => {
    // Overwriting the last cell of the only (full) word: the advance asks for
    // the next clue, but there is none with blanks, so we stay.
    const result = processLetterChange({
      ...base,
      letters: lettersFrom("CATES"),
      row: 0,
      col: 4,
      letter: "R",
    });

    expect(result?.newActiveCell).toEqual([0, 4]);
    expect(result?.newLetters[0][4]).toBe("R");
  });

  it("moves the cursor to the next blank as the word fills in", () => {
    const result = processLetterChange({
      ...base,
      letters: lettersFrom("C.T.R"),
      row: 0,
      col: 1,
      letter: "A",
    });

    expect(result?.newActiveCell).toEqual([0, 3]);
  });
});
