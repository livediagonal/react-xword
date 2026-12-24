/// <reference types="node" />
import { describe, it, expect } from "vitest";
import { buildBoard, parseIpuz, type Cell } from "../board";
import {
  initialState,
  solverReducer as reduce,
  decideLetterAdvance,
  activeWord,
  type SolverAction,
  type SolverState,
} from "../solver";
import { readFileSync } from "node:fs";

const example = readFileSync(
  new URL("../../../examples/public/example.ipuz", import.meta.url),
  "utf8",
);

/*
 * The example mini:     1 2 3 # #
 *                       4 . . 5 #
 *                       6 . . . 7
 *                       # 8 . . .
 *                       # # 9 . .
 * Answers: ELI / MINI / FRAME / APPS / TSP across; EMF / LIRA / INAPT / IMPS / ESP down.
 */
const puzzle = parseIpuz(JSON.parse(example));
const fresh = () => initialState(puzzle.board, puzzle.solution);
const run = (s: SolverState, ...actions: SolverAction[]) =>
  actions.reduce(reduce, s);
const typed = (s: SolverState, text: string) =>
  run(
    s,
    ...[...text].map((letter): SolverAction => ({ type: "type", letter })),
  );
const row = (s: SolverState, r: number) =>
  s.letters[r].map((l) => l || ".").join("");
const at = (s: SolverState) => [s.cursor, activeWord(s)?.number, s.direction];

describe("board", () => {
  it("numbers cells the same way the ipuz file does", () => {
    const fromFile = JSON.parse(example).puzzle.map((r: unknown[]) =>
      r.map((c) =>
        typeof c === "object" && c ? (c as { cell: number }).cell : 0,
      ),
    );
    expect(puzzle.board.numbers).toEqual(fromFile);
  });

  it("orders words across then down", () => {
    expect(
      puzzle.board.words.map((w) => `${w.number}${w.direction[0]}`).join(" "),
    ).toBe("1a 4a 6a 8a 9a 1d 2d 3d 5d 7d");
  });

  it("does not number or make words of single unchecked cells", () => {
    const b = buildBoard([
      [false, true],
      [false, false],
    ]);
    expect(b.numbers).toEqual([
      [1, 0],
      [2, 0],
    ]);
    expect(b.words.map((w) => `${w.number}${w.direction[0]}`)).toEqual([
      "2a",
      "1d",
    ]);
  });
});

describe("decideLetterAdvance (1x5 word)", () => {
  const board = buildBoard([[false, false, false, false, false]]);
  const word = board.words[0];
  const advance = (after: string, col: number, wasEmpty: boolean) =>
    decideLetterAdvance(
      word,
      [[...after].map((c) => (c === "." ? "" : c))],
      [0, col],
      wasEmpty,
    );

  it("moves on when the keystroke completes the word", () => {
    expect(advance("CATER", 4, true)).toEqual({ kind: "clue" });
    expect(advance("CATER", 2, true)).toEqual({ kind: "clue" });
  });
  it("skips ahead to the next blank when filling a gap", () => {
    expect(advance("C.T.R", 0, true)).toEqual({ kind: "cell", cell: [0, 1] });
  });
  it("wraps to an earlier blank when there is none after the cursor", () => {
    expect(advance(".ATER", 4, true)).toEqual({ kind: "cell", cell: [0, 0] });
  });
  it("steps one cell when overwriting a letter mid-word", () => {
    expect(advance("CATER", 1, false)).toEqual({ kind: "cell", cell: [0, 2] });
  });
  it("moves on when overwriting the last cell of a full word", () => {
    expect(advance("CATER", 4, false)).toEqual({ kind: "clue" });
  });
  it("wraps to the remaining blank when overwriting the last cell of an incomplete word", () => {
    expect(advance("CA.ER", 4, false)).toEqual({ kind: "cell", cell: [0, 2] });
  });
});

describe("typing", () => {
  it("starts on 1-Across", () => {
    expect(at(fresh())).toEqual([[0, 0], 1, "across"]);
  });

  it("fills a word and moves on to the next one with a blank", () => {
    const s = typed(fresh(), "ELI");
    expect(row(s, 0)).toBe("ELI..");
    expect(at(s)).toEqual([[1, 0], 4, "across"]);
  });

  it("skips words that are already full", () => {
    let s = typed(fresh(), "ELI");
    s = run(s, { type: "selectWord", direction: "across", number: 6 });
    s = typed(s, "FRAME");
    // 8-Across is next and empty
    expect(at(s)).toEqual([[3, 1], 8, "across"]);
    s = run(s, { type: "selectWord", direction: "across", number: 4 });
    s = typed(s, "MINI");
    // 6-Across is full now, so 4-Across moves on to 8-Across
    expect(at(s)).toEqual([[3, 1], 8, "across"]);
  });

  it("goes on to the down words after the last across word, then wraps", () => {
    let s = run(fresh(), {
      type: "selectWord",
      direction: "across",
      number: 9,
    });
    s = typed(s, "TSP");
    expect(at(s)).toEqual([[0, 0], 1, "down"]);
    // Fill every across word except 1-Across; finishing 7-Down wraps back to it.
    s = run(s, { type: "selectWord", direction: "across", number: 4 });
    s = typed(s, "MINI");
    s = typed(s, "FRAME");
    s = typed(s, "APPS");
    expect(at(s)).toEqual([[0, 0], 1, "down"]);
  });

  it("uppercases letters", () => {
    expect(row(typed(fresh(), "eli"), 0)).toBe("ELI..");
  });
});

describe("erase", () => {
  it("clears the current letter first, then steps back", () => {
    let s = typed(fresh(), "EL");
    expect(at(s)[0]).toEqual([0, 2]);
    s = run(s, { type: "erase" });
    expect(row(s, 0)).toBe("E....");
    expect(at(s)[0]).toEqual([0, 1]);
    s = run(s, { type: "erase" });
    expect(row(s, 0)).toBe(".....");
    expect(at(s)[0]).toEqual([0, 0]);
  });

  it("backs out of the start of a word into the end of the previous word", () => {
    let s = typed(fresh(), "ELI"); // now on 4-Across, empty
    s = run(s, { type: "erase" });
    expect(row(s, 0)).toBe("EL...");
    expect(at(s)).toEqual([[0, 2], 1, "across"]);
  });
});

describe("navigation", () => {
  it("clicking the active cell toggles direction", () => {
    const s = run(fresh(), { type: "select", cell: [0, 0] });
    expect(at(s)).toEqual([[0, 0], 1, "down"]);
  });

  it("clicking another cell keeps the direction when it can", () => {
    const s = run(
      fresh(),
      { type: "toggleDirection" },
      { type: "select", cell: [2, 3] },
    );
    expect(at(s)).toEqual([[2, 3], 5, "down"]);
  });

  it("ignores blocks", () => {
    expect(run(fresh(), { type: "select", cell: [0, 4] })).toEqual(fresh());
  });

  it("an arrow across the direction turns first, then moves, skipping blocks", () => {
    let s = run(fresh(), { type: "move", arrow: "down" });
    expect(at(s)).toEqual([[0, 0], 1, "down"]);
    s = run(
      s,
      { type: "move", arrow: "down" },
      { type: "move", arrow: "down" },
    );
    expect(s.cursor).toEqual([2, 0]);
    s = run(s, { type: "move", arrow: "down" }); // edge of the word below is a block, then the grid edge
    expect(s.cursor).toEqual([2, 0]);
  });

  it("Tab goes to the next word with a blank, and Shift-Tab back", () => {
    let s = run(fresh(), { type: "nextWord" });
    expect(at(s)).toEqual([[1, 0], 4, "across"]);
    s = run(s, { type: "prevWord" }, { type: "prevWord" });
    expect(at(s)).toEqual([[2, 4], 7, "down"]);
  });

  it("Tab lands on the first blank of the target word", () => {
    let s = run(fresh(), { type: "select", cell: [1, 0] });
    s = typed(s, "MI");
    s = run(s, { type: "select", cell: [0, 0] }, { type: "nextWord" });
    expect(at(s)).toEqual([[1, 2], 4, "across"]);
  });
});

describe("finishing", () => {
  const all = "ELIMINIFRAMEAPPSTSP";

  it("locks a correct grid and reports it once", () => {
    const s = typed(fresh(), all);
    expect(s.filled).toEqual({ seq: 1, correct: true });
    expect(s.locked).toBe(true);
    expect(typed(s, "Z").letters).toEqual(s.letters);
  });

  it("reports a full wrong grid each time and stays editable", () => {
    let s = typed(fresh(), all.slice(0, -1) + "X");
    expect(s.filled).toEqual({ seq: 1, correct: false });
    expect(s.locked).toBe(false);
    s = run(s, { type: "select", cell: [4, 4] as Cell });
    s = typed(s, "Y");
    expect(s.filled).toEqual({ seq: 2, correct: false });
  });

  it("checks only filled cells", () => {
    let s = typed(fresh(), "EXI");
    s = run(
      s,
      { type: "select", cell: [0, 0] },
      { type: "check", scope: "word" },
    );
    expect(s.checks[0].slice(0, 3)).toEqual([true, false, true]);
    s = run(s, { type: "check", scope: "puzzle" });
    expect(s.checks[1][0]).toBeUndefined();
  });

  it("reveal fills the solution and locks", () => {
    const s = run(fresh(), { type: "reveal" });
    expect(row(s, 2)).toBe("FRAME");
    expect(s.locked).toBe(true);
  });
});
