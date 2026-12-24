import { useEffect, useRef } from "react";
import type { Direction } from "../core/board";

export interface ClueListProps {
  direction: Direction;
  clues: Record<number, string>;
  /** Number of the active clue in this list, if the active word runs this way. */
  activeNumber?: number | null;
  onSelect?: (number: number) => void;
}

/**
 * One column of clues. Keeps the active clue scrolled into view within the
 * list only, never scrolling the page.
 */
export default function ClueList({
  direction,
  clues,
  activeNumber,
  onSelect,
}: ClueListProps) {
  const listRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const list = listRef.current;
    const item = list?.querySelector<HTMLElement>(".solver-clue-item.active");
    if (!list || !item) return;
    const box = list.getBoundingClientRect();
    const r = item.getBoundingClientRect();
    if (r.top < box.top)
      list.scrollBy({ top: r.top - box.top, behavior: "smooth" });
    else if (r.bottom > box.bottom)
      list.scrollBy({ top: r.bottom - box.bottom, behavior: "smooth" });
  }, [activeNumber]);

  return (
    <div className="solver-clue-section">
      <h3>{direction === "across" ? "Across" : "Down"}</h3>
      <div className="solver-clue-list" ref={listRef}>
        {Object.entries(clues).map(([n, text]) => {
          const number = Number(n);
          return (
            <div
              key={n}
              className={`solver-clue-item ${number === activeNumber ? "active" : ""}`}
              onClick={(e) => {
                e.preventDefault();
                onSelect?.(number);
              }}
            >
              <span className="solver-clue-number">{n}.</span> {text}
            </div>
          );
        })}
      </div>
    </div>
  );
}
