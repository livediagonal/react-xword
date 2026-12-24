import type { IPuzPuzzle } from "../types/ipuz";

export type Direction = "across" | "down";
export type Cell = readonly [row: number, col: number];

/** One answer slot: a run of two or more white cells. */
export interface Word {
  number: number;
  direction: Direction;
  cells: Cell[];
}

/**
 * The fixed shape of a puzzle: which cells are blocks, how they are numbered
 * and which words they form. Built once per grid; everything that navigates
 * reads from it instead of rescanning the grid.
 */
export interface Board {
  rows: number;
  columns: number;
  /** true for a block (black square). */
  blocks: boolean[][];
  /** Clue number printed in each cell, 0 for none. */
  numbers: number[][];
  /** Every word, across words in number order, then down words. */
  words: Word[];
  /** The across and down word through each cell, if any. */
  wordAt: Record<Direction, (Word | null)[][]>;
}

export const other = (d: Direction): Direction =>
  d === "across" ? "down" : "across";

export const sameCell = (
  a: Cell | null | undefined,
  b: Cell | null | undefined,
) => !!a && !!b && a[0] === b[0] && a[1] === b[1];

/** Builds the board from a block map (true = block). */
export function buildBoard(blocks: boolean[][]): Board {
  const rows = blocks.length;
  const columns = rows ? blocks[0].length : 0;
  const white = (r: number, c: number) =>
    r >= 0 && r < rows && c >= 0 && c < columns && !blocks[r][c];

  const numbers = blocks.map((row) => row.map(() => 0));
  const empty = () => blocks.map((row) => row.map((): Word | null => null));
  const wordAt: Board["wordAt"] = { across: empty(), down: empty() };
  const across: Word[] = [];
  const down: Word[] = [];

  let next = 1;
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < columns; c++) {
      if (!white(r, c)) continue;
      const startsAcross = !white(r, c - 1) && white(r, c + 1);
      const startsDown = !white(r - 1, c) && white(r + 1, c);
      if (!startsAcross && !startsDown) continue;
      const number = next++;
      numbers[r][c] = number;
      if (startsAcross) {
        const cells: Cell[] = [];
        for (let cc = c; white(r, cc); cc++) cells.push([r, cc]);
        across.push({ number, direction: "across", cells });
      }
      if (startsDown) {
        const cells: Cell[] = [];
        for (let rr = r; white(rr, c); rr++) cells.push([rr, c]);
        down.push({ number, direction: "down", cells });
      }
    }
  }

  const words = [...across, ...down];
  for (const w of words)
    for (const [r, c] of w.cells) wordAt[w.direction][r][c] = w;
  return { rows, columns, blocks, numbers, words, wordAt };
}

export const findWord = (board: Board, direction: Direction, number: number) =>
  board.words.find((w) => w.direction === direction && w.number === number) ??
  null;

export const firstWhiteCell = (board: Board): Cell | null => {
  for (let r = 0; r < board.rows; r++)
    for (let c = 0; c < board.columns; c++)
      if (!board.blocks[r][c]) return [r, c];
  return null;
};

export type ClueMap = Record<Direction, Record<number, string>>;

export interface ParsedPuzzle {
  board: Board;
  /** Uppercase answer letters, "" for blocks or when the file has none. */
  solution: string[][] | null;
  clues: ClueMap;
}

/** Reads the parts of an ipuz file the solver needs. */
export function parseIpuz(ipuz: IPuzPuzzle): ParsedPuzzle {
  const blocks = ipuz.puzzle.map((row) => row.map((cell) => cell === "#"));
  const board = buildBoard(blocks);

  const solution = ipuz.solution
    ? ipuz.solution.map((row, r) =>
        row.map((cell, c) =>
          blocks[r][c] || cell == null || cell === "#"
            ? ""
            : String(cell).toUpperCase(),
        ),
      )
    : null;

  const clues: ClueMap = { across: {}, down: {} };
  for (const [n, text] of ipuz.clues?.Across ?? []) clues.across[n] = text;
  for (const [n, text] of ipuz.clues?.Down ?? []) clues.down[n] = text;

  return { board, solution, clues };
}
