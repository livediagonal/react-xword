import { useCallback, useEffect, useMemo, useReducer, useRef } from "react";
import type React from "react";
import type { IPuzPuzzle } from "../types/ipuz";
import { parseIpuz } from "../core/board";
import {
  activeWord,
  crossingWord,
  initialState,
  keyToAction,
  solverReducer,
  type SolverState,
} from "../core/solver";

export interface UseCrosswordOptions {
  /** Called once each time the last empty cell is filled. */
  onFilled?: (result: { correct: boolean; letters: string[][] }) => void;
}

/**
 * The solving engine without any UI: state, the dispatch that changes it, and
 * a keyboard handler. CrosswordSolver is built on this; a host can build its
 * own screen on it too.
 */
export function useCrossword(
  puzzle: IPuzPuzzle,
  { onFilled }: UseCrosswordOptions = {},
) {
  /*
   * Keyed by content, not object identity: hosts hand over a fresh copy of the
   * same puzzle all the time (a refetch, StrictMode's double effects), and a
   * new copy must not wipe the solve in progress. Only a different grid,
   * solution or clue set starts over.
   */
  const contentKey = JSON.stringify([
    puzzle.puzzle,
    puzzle.solution,
    puzzle.clues,
  ]);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const parsed = useMemo(() => parseIpuz(puzzle), [contentKey]);
  const [state, dispatch] = useReducer(solverReducer, parsed, (p) =>
    initialState(p.board, p.solution),
  );

  const loadedKey = useRef(contentKey);
  useEffect(() => {
    if (loadedKey.current === contentKey) return;
    loadedKey.current = contentKey;
    dispatch({ type: "load", board: parsed.board, solution: parsed.solution });
  }, [contentKey, parsed]);

  const onFilledRef = useRef(onFilled);
  useEffect(() => {
    onFilledRef.current = onFilled;
  });
  const lastSeq = useRef(0);
  useEffect(() => {
    if (!state.filled || state.filled.seq === lastSeq.current) return;
    lastSeq.current = state.filled.seq;
    onFilledRef.current?.({
      correct: state.filled.correct,
      letters: state.letters,
    });
  }, [state.filled, state.letters]);

  const onKeyDown = useCallback((e: React.KeyboardEvent) => {
    const action = keyToAction(e);
    if (!action) return;
    e.preventDefault();
    dispatch(action);
  }, []);

  return {
    state,
    dispatch,
    onKeyDown,
    clues: parsed.clues,
    activeWord: activeWord(state),
    crossingWord: crossingWord(state),
  };
}

export type CrosswordController = ReturnType<typeof useCrossword>;
export type { SolverState };
