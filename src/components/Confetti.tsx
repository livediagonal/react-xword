import React from "react";

const COLORS = ["#f00", "#0f0", "#00f", "#ff0", "#f0f", "#0ff"];
const PIECES = 20;

/**
 * Celebration overlay. Each piece's position and timing is derived from its
 * index and handed to CSS as custom properties, so the look is tuned by the
 * constants above rather than by hand-written :nth-child rules.
 */
const Confetti: React.FC = () => (
  <div className="confetti-container" aria-hidden="true">
    {Array.from({ length: PIECES }, (_, i) => (
      <div
        key={i}
        className="confetti"
        style={
          {
            // Two interleaved columns so pieces don't fall in lockstep.
            "--confetti-left": `${(i % 10) * 10 + (i < 10 ? 5 : 10)}%`,
            "--confetti-delay": `${(i % 10) * 0.2 + (i < 10 ? 0 : 0.1)}s`,
            "--confetti-duration": `${3.5 + ((i * 7) % 10) / 10}s`,
            "--confetti-size": `${6 + (i % 5)}px`,
            "--confetti-color": COLORS[i % COLORS.length],
          } as React.CSSProperties
        }
      />
    ))}
  </div>
);

export default Confetti;
