import {
  type Board,
  type Cell,
  type Direction,
  type Word,
  other,
  sameCell,
  findWord,
  firstWhiteCell,
} from "./board";

/**
 * Everything that changes while someone solves. Pure data: the reducer below
 * is the only thing that produces a new one, so any host (the full solver, an
 * admin preview, a test) gets the same behavior.
 */
export interface SolverState {
  board: Board;
  /** Uppercase answers, or null when the puzzle shipped without them. */
  solution: string[][] | null;
  letters: string[][];
  /** Result of the last check per cell: true right, false wrong, undefined unchecked. */
  checks: (boolean | undefined)[][];
  cursor: Cell | null;
  direction: Direction;
  /** A locked grid can still be navigated, but not edited. */
  locked: boolean;
  /**
   * Set by the keystroke that fills the last empty cell. `seq` increases every
   * time, so a host can react once per attempt (confetti, or "not quite right").
   */
  filled: { seq: number; correct: boolean } | null;
}

export type Arrow = "up" | "down" | "left" | "right";

export type SolverAction =
  | { type: "select"; cell: Cell }
  | { type: "toggleDirection" }
  | { type: "selectWord"; direction: Direction; number: number }
  | { type: "nextWord" }
  | { type: "prevWord" }
  | { type: "move"; arrow: Arrow }
  | { type: "type"; letter: string }
  | { type: "erase" }
  | { type: "check"; scope: "word" | "puzzle" }
  | { type: "reveal" }
  | { type: "setLocked"; locked: boolean }
  | { type: "load"; board: Board; solution: string[][] | null };

const grid = <T>(board: Board, value: () => T): T[][] =>
  board.blocks.map((row) => row.map(value));

export function initialState(
  board: Board,
  solution: string[][] | null,
): SolverState {
  const first = board.words[0] ?? null;
  return {
    board,
    solution,
    letters: grid(board, () => ""),
    checks: grid(board, (): boolean | undefined => undefined),
    cursor: first ? first.cells[0] : firstWhiteCell(board),
    direction: first ? first.direction : "across",
    locked: false,
    filled: null,
  };
}

// ---- Selectors ----------------------------------------------------------

/** The word the cursor is in, in the current direction. */
export function activeWord(s: SolverState): Word | null {
  if (!s.cursor) return null;
  const [r, c] = s.cursor;
  return (
    s.board.wordAt[s.direction][r][c] ??
    s.board.wordAt[other(s.direction)][r][c]
  );
}

/** The word crossing the cursor, in the other direction. */
export function crossingWord(s: SolverState): Word | null {
  const active = activeWord(s);
  if (!s.cursor || !active) return null;
  const [r, c] = s.cursor;
  return s.board.wordAt[other(active.direction)][r][c];
}

export const firstEmptyCell = (word: Word, letters: string[][]): Cell | null =>
  word.cells.find(([r, c]) => !letters[r][c]) ?? null;

export const isFull = (board: Board, letters: string[][]) =>
  board.blocks.every((row, r) =>
    row.every((block, c) => block || !!letters[r][c]),
  );

export const isCorrect = (
  board: Board,
  letters: string[][],
  solution: string[][] | null,
) =>
  !!solution &&
  board.blocks.every((row, r) =>
    row.every(
      (block, c) => block || letters[r][c].toUpperCase() === solution[r][c],
    ),
  );

/**
 * The next word after `from` in reading order (across words, then down, then
 * around again), or the previous one for step -1. With `skipFull`, only words
 * that still have an empty cell count.
 */
export function stepWord(
  s: SolverState,
  from: Word | null,
  step: 1 | -1,
  skipFull: boolean,
): Word | null {
  const { words } = s.board;
  const n = words.length;
  if (!n) return null;
  const start = from ? words.indexOf(from) : step === 1 ? -1 : n;
  for (let k = 1; k <= n; k++) {
    const w = words[(((start + k * step) % n) + n) % n];
    if (w === from && skipFull) continue;
    if (!skipFull || firstEmptyCell(w, s.letters)) return w;
  }
  return null;
}

/**
 * Where the cursor goes after typing a letter, within the current word:
 * - "clue": the word is done, move on to the next word with a blank;
 * - "cell": move to this cell;
 * - "stay": nowhere to go.
 *
 * Filling a blank skips ahead to the next blank in the word (wrapping to an
 * earlier one), and completing the word moves on. Overwriting a letter steps
 * one cell, like a typewriter, and only moves on from the word's last cell.
 */
export type LetterAdvance =
  { kind: "cell"; cell: Cell } | { kind: "clue" } | { kind: "stay" };

export function decideLetterAdvance(
  word: Word,
  letters: string[][],
  cursor: Cell,
  wasEmpty: boolean,
): LetterAdvance {
  const i = word.cells.findIndex((cell) => sameCell(cell, cursor));
  const empty = (cell: Cell) => !letters[cell[0]][cell[1]];
  const complete = !word.cells.some(empty);
  if (complete && wasEmpty) return { kind: "clue" };

  const nextBlank =
    word.cells.slice(i + 1).find(empty) ??
    word.cells.slice(0, i).find(empty) ??
    null;
  const nextCell = word.cells[i + 1] ?? null;
  const target = wasEmpty ? (nextBlank ?? nextCell) : nextCell;

  if (target) return { kind: "cell", cell: target };
  if (complete) return { kind: "clue" };
  return nextBlank ? { kind: "cell", cell: nextBlank } : { kind: "stay" };
}

// ---- Reducer ------------------------------------------------------------

const goTo = (s: SolverState, word: Word | null): SolverState =>
  word
    ? {
        ...s,
        direction: word.direction,
        cursor: firstEmptyCell(word, s.letters) ?? word.cells[0],
      }
    : s;

const setCell = (s: SolverState, [r, c]: Cell, letter: string) => {
  const letters = s.letters.map((row) => [...row]);
  const checks = s.checks.map((row) => [...row]);
  letters[r][c] = letter;
  checks[r][c] = undefined;
  return { letters, checks };
};

function select(s: SolverState, cell: Cell): SolverState {
  const [r, c] = cell;
  if (s.board.blocks[r]?.[c] !== false) return s;
  if (sameCell(s.cursor, cell)) return toggleDirection(s);
  const direction = s.board.wordAt[s.direction][r][c]
    ? s.direction
    : other(s.direction);
  return { ...s, cursor: cell, direction };
}

function toggleDirection(s: SolverState): SolverState {
  if (!s.cursor) return s;
  const [r, c] = s.cursor;
  const flipped = other(s.direction);
  return s.board.wordAt[flipped][r][c] ? { ...s, direction: flipped } : s;
}

function move(s: SolverState, arrow: Arrow): SolverState {
  if (!s.cursor) return s;
  const axis: Direction =
    arrow === "left" || arrow === "right" ? "across" : "down";
  const [r0, c0] = s.cursor;
  // An arrow across the current direction turns first, then moves.
  if (s.direction !== axis) {
    return s.board.wordAt[axis][r0][c0] ? { ...s, direction: axis } : s;
  }
  const [dr, dc] = { up: [-1, 0], down: [1, 0], left: [0, -1], right: [0, 1] }[
    arrow
  ];
  for (
    let r = r0 + dr, c = c0 + dc;
    r >= 0 && r < s.board.rows && c >= 0 && c < s.board.columns;
    r += dr, c += dc
  ) {
    if (!s.board.blocks[r][c]) {
      const direction = s.board.wordAt[axis][r][c] ? axis : other(axis);
      return { ...s, cursor: [r, c], direction };
    }
  }
  // At the edge: turn instead.
  return toggleDirection(s);
}

function type(s: SolverState, letter: string): SolverState {
  if (s.locked || !s.cursor) return s;
  const [r, c] = s.cursor;
  const wasEmpty = !s.letters[r][c];
  let next: SolverState = {
    ...s,
    ...setCell(s, s.cursor, letter.toUpperCase()),
  };

  const word = activeWord(next);
  if (word) {
    const advance = decideLetterAdvance(word, next.letters, s.cursor, wasEmpty);
    if (advance.kind === "cell") next = { ...next, cursor: advance.cell };
    else if (advance.kind === "clue")
      next = goTo(next, stepWord(next, word, 1, true));
  }

  if (isFull(next.board, next.letters)) {
    const correct = isCorrect(next.board, next.letters, next.solution);
    next = {
      ...next,
      locked: correct,
      filled: { seq: (s.filled?.seq ?? 0) + 1, correct },
    };
  }
  return next;
}

/**
 * Backspace: clear the cursor's letter; on an empty cell, step back first
 * and clear that one; at the start of a word, back into the end of the
 * previous word.
 */
function erase(s: SolverState): SolverState {
  if (s.locked || !s.cursor) return s;
  const [r, c] = s.cursor;
  if (s.letters[r][c]) return { ...s, ...setCell(s, s.cursor, "") };

  const word = activeWord(s);
  if (!word) return s;
  const i = word.cells.findIndex((cell) => sameCell(cell, s.cursor));
  if (i > 0) {
    const prev = word.cells[i - 1];
    return { ...s, ...setCell(s, prev, ""), cursor: prev };
  }
  const prevWord = stepWord(s, word, -1, false);
  if (!prevWord || prevWord === word) return s;
  const last = prevWord.cells[prevWord.cells.length - 1];
  return {
    ...s,
    ...setCell(s, last, ""),
    cursor: last,
    direction: prevWord.direction,
  };
}

function check(s: SolverState, scope: "word" | "puzzle"): SolverState {
  const solution = s.solution;
  if (!solution) return s;
  const cells: Cell[] =
    scope === "word"
      ? (activeWord(s)?.cells ?? [])
      : s.board.blocks.flatMap((row, r) =>
          row.flatMap((block, c): Cell[] => (block ? [] : [[r, c]])),
        );
  const checks = s.checks.map((row) => [...row]);
  // Only filled cells are marked: an empty square isn't wrong yet.
  for (const [r, c] of cells)
    if (s.letters[r][c]) checks[r][c] = s.letters[r][c] === solution[r][c];
  return { ...s, checks };
}

function reveal(s: SolverState): SolverState {
  if (!s.solution) return s;
  const solution = s.solution;
  return {
    ...s,
    letters: solution.map((row) => [...row]),
    checks: s.board.blocks.map((row) =>
      row.map((block) => (block ? undefined : true)),
    ),
    locked: true,
  };
}

export function solverReducer(s: SolverState, a: SolverAction): SolverState {
  switch (a.type) {
    case "select":
      return select(s, a.cell);
    case "toggleDirection":
      return toggleDirection(s);
    case "selectWord":
      return goTo(s, findWord(s.board, a.direction, a.number));
    case "nextWord":
      return goTo(
        s,
        stepWord(s, activeWord(s), 1, true) ??
          stepWord(s, activeWord(s), 1, false),
      );
    case "prevWord":
      return goTo(
        s,
        stepWord(s, activeWord(s), -1, true) ??
          stepWord(s, activeWord(s), -1, false),
      );
    case "move":
      return move(s, a.arrow);
    case "type":
      return type(s, a.letter);
    case "erase":
      return erase(s);
    case "check":
      return check(s, a.scope);
    case "reveal":
      return reveal(s);
    case "setLocked":
      return { ...s, locked: a.locked };
    case "load":
      return initialState(a.board, a.solution);
  }
}

const EDIT_KEY = /^[a-zA-Z0-9\-/:;()$&@".,?!']$/;

/** Maps a key press to the solver action it means, or null for keys it ignores. */
export function keyToAction(e: {
  key: string;
  shiftKey?: boolean;
}): SolverAction | null {
  if (e.key.length === 1 && EDIT_KEY.test(e.key))
    return { type: "type", letter: e.key };
  switch (e.key) {
    case "Backspace":
    case "Delete":
      return { type: "erase" };
    case "Tab":
      return { type: e.shiftKey ? "prevWord" : "nextWord" };
    case "ArrowUp":
      return { type: "move", arrow: "up" };
    case "ArrowDown":
      return { type: "move", arrow: "down" };
    case "ArrowLeft":
      return { type: "move", arrow: "left" };
    case "ArrowRight":
      return { type: "move", arrow: "right" };
    default:
      return null;
  }
}
