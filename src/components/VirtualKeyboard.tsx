import React, { useState } from "react";
import "../styles/tokens.css";
import "../styles/VirtualKeyboard.css";

export interface VirtualKeyboardProps {
  /** Text of the active clue, shown in the bar above the keys. */
  clueText?: string | null;
  /** A letter, digit or symbol key. */
  onKey: (key: string) => void;
  onBackspace: () => void;
  onPrevClue?: () => void;
  onNextClue?: () => void;
  /** Tapping the clue bar. */
  onToggleDirection?: () => void;
}

const LETTERS = [
  ["Q", "W", "E", "R", "T", "Y", "U", "I", "O", "P"],
  ["A", "S", "D", "F", "G", "H", "J", "K", "L"],
  ["Z", "X", "C", "V", "B", "N", "M"],
];
const SYMBOLS = [
  ["1", "2", "3", "4", "5", "6", "7", "8", "9", "0"],
  ["-", "/", ":", ";", "(", ")", "$", "&", "@", '"'],
  [".", ",", "?", "!", "'"],
];

/*
 * Keys act on touchend and cancel the click that follows, so one tap is one
 * keystroke. Mouse clicks (desktop testing) still work through onClick.
 */
const tap = (action: () => void) => ({
  onClick: action,
  onTouchStart: (e: React.TouchEvent<HTMLElement>) =>
    e.currentTarget.classList.add("key-active"),
  onTouchEnd: (e: React.TouchEvent<HTMLElement>) => {
    e.preventDefault();
    e.currentTarget.classList.remove("key-active");
    action();
  },
  onTouchCancel: (e: React.TouchEvent<HTMLElement>) =>
    e.currentTarget.classList.remove("key-active"),
});

const Chevron = ({ points }: { points: string }) => (
  <svg
    width="28"
    height="28"
    viewBox="0 0 28 28"
    fill="none"
    stroke="currentColor"
    strokeWidth="2.5"
    strokeLinecap="round"
    strokeLinejoin="round"
  >
    <polyline points={points} />
  </svg>
);

export default function VirtualKeyboard({
  clueText,
  onKey,
  onBackspace,
  onPrevClue,
  onNextClue,
  onToggleDirection,
}: VirtualKeyboardProps) {
  const [symbols, setSymbols] = useState(false);
  const rows = symbols ? SYMBOLS : LETTERS;

  return (
    <div className="virtual-keyboard">
      <div className="keyboard-controls">
        <button
          className="control-button prev-clue"
          onClick={onPrevClue}
          aria-label="Previous clue"
          title="Previous clue"
        >
          <Chevron points="18 6 10 14 18 22" />
        </button>
        <div
          className="control-button active-clue"
          onClick={onToggleDirection}
          aria-label="Toggle direction"
          title="Switch direction"
        >
          {clueText ? (
            <span className="clue-text">{clueText}</span>
          ) : (
            <span className="no-clue">No active clue</span>
          )}
        </div>
        <button
          className="control-button next-clue"
          onClick={onNextClue}
          aria-label="Next clue"
          title="Next clue"
        >
          <Chevron points="10 6 18 14 10 22" />
        </button>
      </div>

      {rows.map((row, i) => (
        <div key={i} className="keyboard-row">
          {i === 2 && (
            <button
              className="keyboard-key mode-switch-key"
              {...tap(() => setSymbols((v) => !v))}
            >
              {symbols ? "ABC" : "123"}
            </button>
          )}
          {row.map((k) => (
            <button key={k} className="keyboard-key" {...tap(() => onKey(k))}>
              {k}
            </button>
          ))}
          {i === 2 && (
            <button
              className="keyboard-key backspace-key"
              aria-label="Backspace"
              {...tap(onBackspace)}
            >
              ⌫
            </button>
          )}
        </div>
      ))}
    </div>
  );
}
