import React, { useCallback, useEffect, useRef, useState } from "react";
import "../styles/tokens.css";
import "../styles/CrosswordSolver.css";
import type { IPuzPuzzle } from "../types/ipuz";
import { useCrossword } from "../hooks/useCrossword";
import { useIsTouchLayout } from "../hooks/useIsTouchLayout";
import CrosswordGrid from "./CrosswordGrid";
import ClueList from "./ClueList";
import VirtualKeyboard from "./VirtualKeyboard";
import Modal from "./Modal";
import Toast from "./Toast";
import Confetti from "./Confetti";

export interface CrosswordSolverProps {
  /** The puzzle data in IPuz format */
  ipuzData: IPuzPuzzle;
  /**
   * Called when the puzzle is solved, with the solve time in seconds and the
   * completed grid (null for blocks).
   */
  onComplete?: (completionTime: number, grid: (string | null)[][]) => void;
  /** Elements for the left side of the actions bar, opposite the timer. */
  leftNavElements?: React.ReactNode;
  /**
   * Called when the solver dismisses the splash. May return a timestamp string
   * (e.g. SQLite's CURRENT_TIMESTAMP) to time the solve from.
   *
   * The splash stays up until this settles, so the grid never becomes typeable
   * before whatever the host does here has finished. Throw to say the puzzle
   * could not be started: the splash remains, shows the error's message, and
   * offers another try.
   */
  onStart?: () => void | string | Promise<void | string>;
  /** Show the puzzle as solved and locked: no splash, no timer, no editing. */
  isComplete?: boolean;
  /** Title for the splash. */
  splashTitle?: string | React.ReactNode;
  /** Description for the splash. */
  splashDescription?: string | React.ReactNode;
  /**
   * Dark mode. The solver renders what it is told and owns none of this: the
   * toggle lives in the host app, next to its other display settings.
   */
  darkMode?: boolean;
  /**
   * The recorded solve time in milliseconds, for a puzzle that is already
   * complete when it loads. Without it a reopened puzzle would show 0:00.
   */
  completionTimeMs?: number | null;
}

const formatTime = (seconds: number) =>
  `${Math.floor(seconds / 60)}:${(seconds % 60).toString().padStart(2, "0")}`;

const InfoIcon = () => (
  <svg
    xmlns="http://www.w3.org/2000/svg"
    width="16"
    height="16"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
  >
    <circle cx="12" cy="12" r="10" />
    <line x1="12" y1="16" x2="12" y2="12" />
    <line x1="12" y1="8" x2="12.01" y2="8" />
  </svg>
);
const PencilIcon = () => (
  <svg
    xmlns="http://www.w3.org/2000/svg"
    width="16"
    height="16"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
  >
    <path d="M17 3a2.85 2.83 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5L17 3z" />
  </svg>
);

/** The complete solving experience: splash, timer, clues, grid, checks. */
export default function CrosswordSolver({
  ipuzData,
  onComplete,
  leftNavElements,
  onStart,
  isComplete = false,
  splashTitle,
  splashDescription,
  darkMode = false,
  completionTimeMs,
}: CrosswordSolverProps) {
  const touchLayout = useIsTouchLayout();

  // ---- Timer ----
  const [startedAt, setStartedAt] = useState<number | null>(null);
  const [now, setNow] = useState(0);
  const [finalSeconds, setFinalSeconds] = useState<number | null>(null);
  const running = startedAt !== null && finalSeconds === null;
  useEffect(() => {
    if (!running) return;
    const id = setInterval(() => setNow(Date.now()), 100);
    return () => clearInterval(id);
  }, [running]);
  const shownSeconds =
    isComplete && completionTimeMs != null
      ? Math.floor(completionTimeMs / 1000)
      : (finalSeconds ??
        (startedAt ? Math.max(0, Math.floor((now - startedAt) / 1000)) : 0));

  // ---- Solving ----
  const [solved, setSolved] = useState(false);
  const [showWrong, setShowWrong] = useState(false);
  const onCompleteRef = useRef(onComplete);
  useEffect(() => {
    onCompleteRef.current = onComplete;
  });

  const startedAtRef = useRef<number | null>(null);
  const { state, dispatch, onKeyDown, clues, activeWord } = useCrossword(
    ipuzData,
    {
      onFilled: ({ correct, letters }) => {
        if (!correct) {
          setShowWrong(true);
          return;
        }
        const seconds = startedAtRef.current
          ? Math.floor((Date.now() - startedAtRef.current) / 1000)
          : 0;
        setFinalSeconds(seconds);
        setShowWrong(false);
        setSolved(true);
        onCompleteRef.current?.(
          seconds,
          letters.map((row, r) =>
            row.map((l, c) => (state.board.blocks[r][c] || !l ? null : l)),
          ),
        );
      },
    },
  );

  // ---- Splash and start ----
  const [showSplash, setShowSplash] = useState(!isComplete);
  const [starting, setStarting] = useState(false);
  const [startError, setStartError] = useState<string | null>(null);
  const startingRef = useRef(false);
  const [showInfo, setShowInfo] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);

  // Nothing is editable until the solve has started, or once it's finished.
  const done = solved || isComplete;
  useEffect(() => {
    if (isComplete) dispatch({ type: "reveal" });
  }, [isComplete, state.board, dispatch]);
  useEffect(() => {
    if (!isComplete && !solved)
      dispatch({ type: "setLocked", locked: showSplash });
  }, [showSplash, isComplete, solved, dispatch]);

  const start = useCallback(async () => {
    /*
     * The splash stays up until the start is acknowledged, so a failed start
     * can't leave a typeable grid with no server session behind it. Enter and
     * overlay clicks both land here; a start in flight swallows them.
     */
    if (startingRef.current) return;
    startingRef.current = true;
    setStarting(true);
    setStartError(null);
    let timestamp: string | void | undefined;
    try {
      timestamp = await onStart?.();
    } catch (err) {
      setStartError(
        err instanceof Error && err.message
          ? err.message
          : "Could not start the puzzle. Check your connection and try again.",
      );
      return;
    } finally {
      startingRef.current = false;
      setStarting(false);
    }
    const t = timestamp ? new Date(timestamp).getTime() : Date.now();
    startedAtRef.current = t;
    setStartedAt(t);
    setNow(Date.now());
    setShowSplash(false);
  }, [onStart]);

  // ---- Chrome ----
  const menuRef = useRef<HTMLDivElement>(null);
  const toggleRef = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    const close = (e: MouseEvent) => {
      const t = e.target as Node;
      if (!menuRef.current?.contains(t) && !toggleRef.current?.contains(t))
        setMenuOpen(false);
    };
    document.addEventListener("mousedown", close);
    return () => document.removeEventListener("mousedown", close);
  }, []);

  /*
   * Tapping a cell must not zoom the page. This is the only place the solver
   * touches the viewport meta tag; it restores whatever the host had on unmount
   * so an embedded solver doesn't permanently disable zoom for the whole app.
   */
  useEffect(() => {
    const meta = document.querySelector('meta[name="viewport"]');
    if (!meta) return;
    const original = meta.getAttribute("content");
    meta.setAttribute(
      "content",
      "width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no",
    );
    return () => {
      if (original === null) meta.removeAttribute("content");
      else meta.setAttribute("content", original);
    };
  }, []);

  const meta = ipuzData.metadata;
  const hasMetadata = !!(
    meta?.title?.trim() ||
    meta?.author?.trim() ||
    meta?.notes?.trim()
  );
  const clueText = activeWord
    ? clues[activeWord.direction][activeWord.number]
    : null;
  const activeIn = (d: "across" | "down") =>
    activeWord?.direction === d ? activeWord.number : null;

  return (
    <div className={`solver-container ${darkMode ? "dark-mode" : ""}`}>
      {solved && <Confetti />}
      <div className="solver-content">
        {!touchLayout && (
          <div className="solver-clues-container">
            {(["across", "down"] as const).map((d) => (
              <ClueList
                key={d}
                direction={d}
                clues={clues[d]}
                activeNumber={activeIn(d)}
                onSelect={(number) =>
                  dispatch({ type: "selectWord", direction: d, number })
                }
              />
            ))}
          </div>
        )}
        <div className="solver-main-area">
          <div className="solver-actions">
            <div className="solver-actions-left">{leftNavElements}</div>
            <div className="solver-actions-group">
              <div className="solver-timer">{formatTime(shownSeconds)}</div>
              {hasMetadata && (
                <button
                  className="solver-actions-toggle"
                  onClick={() => setShowInfo(true)}
                  aria-label="Show puzzle information"
                >
                  <InfoIcon />
                </button>
              )}
              <button
                ref={toggleRef}
                className="solver-actions-toggle"
                onClick={() => setMenuOpen((o) => !o)}
                aria-label="Toggle actions menu"
              >
                <PencilIcon />
              </button>
            </div>
            <div
              ref={menuRef}
              className={`solver-actions-menu ${menuOpen ? "open" : ""}`}
            >
              <button
                className="solver-action-button"
                disabled={!activeWord || done}
                onClick={() => {
                  dispatch({ type: "check", scope: "word" });
                  setMenuOpen(false);
                }}
              >
                Check Answer
              </button>
              <button
                className="solver-action-button"
                disabled={done}
                onClick={() => {
                  dispatch({ type: "check", scope: "puzzle" });
                  setMenuOpen(false);
                }}
              >
                Check Puzzle
              </button>
            </div>
          </div>

          <div className="solver-grid-container">
            <CrosswordGrid
              board={state.board}
              letters={state.letters}
              cursor={state.cursor}
              highlight={activeWord?.cells}
              checks={state.checks}
              completed={done}
              onCellClick={(cell) => dispatch({ type: "select", cell })}
              onKeyDown={onKeyDown}
              autoFocus={!showSplash && !showInfo}
            />
          </div>

          {touchLayout && (
            <VirtualKeyboard
              clueText={clueText}
              onKey={(letter) => dispatch({ type: "type", letter })}
              onBackspace={() => dispatch({ type: "erase" })}
              onPrevClue={() => dispatch({ type: "prevWord" })}
              onNextClue={() => dispatch({ type: "nextWord" })}
              onToggleDirection={() => dispatch({ type: "toggleDirection" })}
            />
          )}
        </div>
      </div>

      <Toast
        isVisible={showWrong}
        message="Not quite right. Keep solving!"
        type="error"
        onClose={() => setShowWrong(false)}
        duration={1000}
      />

      {!isComplete && (
        <Modal
          isOpen={showSplash}
          onClose={start}
          title={splashTitle || "Ready to Solve?"}
          message={
            <>
              {splashDescription ||
                "The timer will start when you begin solving the puzzle."}
              {startError && (
                <div className="solver-start-error">{startError}</div>
              )}
            </>
          }
          type="start"
          buttonText={
            starting ? "Starting…" : startError ? "Try Again" : "Start"
          }
        />
      )}

      <Modal
        isOpen={showInfo}
        onClose={() => setShowInfo(false)}
        title="Puzzle Information"
        message={
          <div className="puzzle-info">
            {meta?.title && (
              <div className="puzzle-info-item">
                <strong>Title:</strong> {meta.title}
              </div>
            )}
            {meta?.author && (
              <div className="puzzle-info-item">
                <strong>Author:</strong> {meta.author}
              </div>
            )}
            {meta?.notes && (
              <div className="puzzle-info-item">
                <strong>Notes:</strong> {meta.notes}
              </div>
            )}
          </div>
        }
        type="info"
      />
    </div>
  );
}
