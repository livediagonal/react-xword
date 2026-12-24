import { useEffect, useState } from "react";
import { CrosswordSolver, type IPuzPuzzle } from "react-xword";

/*
 * Example host app. Also the page the Playwright tests drive, so it records the
 * solver's callbacks on window.__xw and reads a few options from the URL:
 *   ?dark=1      dark mode
 *   ?complete=1  load the puzzle as already solved
 */
declare global {
  interface Window {
    __xw: { starts: number; completions: { seconds: number }[] };
  }
}
window.__xw = { starts: 0, completions: [] };

const params = new URLSearchParams(window.location.search);

export default function App() {
  const [puzzle, setPuzzle] = useState<IPuzPuzzle | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetch("/example.ipuz")
      .then((r) => {
        if (!r.ok) throw new Error(`HTTP ${r.status}`);
        return r.json() as Promise<IPuzPuzzle>;
      })
      .then(setPuzzle)
      .catch((e: Error) => setError(`Failed to load puzzle: ${e.message}`));
  }, []);

  if (error)
    return <div style={{ color: "red", padding: "1rem" }}>{error}</div>;
  if (!puzzle) return <div style={{ padding: "2rem" }}>Loading puzzle…</div>;

  return (
    <CrosswordSolver
      ipuzData={puzzle}
      darkMode={params.get("dark") === "1"}
      isComplete={params.get("complete") === "1"}
      completionTimeMs={params.get("complete") === "1" ? 83_000 : null}
      onStart={() => {
        window.__xw.starts++;
      }}
      onComplete={(seconds) => {
        window.__xw.completions.push({ seconds });
      }}
    />
  );
}
