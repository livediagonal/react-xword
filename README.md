# react-xword

React components for solving crosswords in the [ipuz](http://www.ipuz.org/) format: a
complete solver, plus the pieces it's built from for apps that need their own screen
(an editor's preview, a constructor).

## Install

```bash
npm install github:livediagonal/react-xword
```

React 18 or 19 is a peer dependency. The package builds itself on install.

## The full solver

```tsx
import { CrosswordSolver, type IPuzPuzzle } from "react-xword";
import "react-xword/styles.css";

<CrosswordSolver
  ipuzData={puzzle}
  onStart={async () => {
    /* open a session; return a start timestamp to time from it */
  }}
  onComplete={(seconds, grid) => save(seconds, grid)}
/>;
```

| Prop | |
|---|---|
| `ipuzData` | The puzzle. `clues` may be missing, to draw the board before they load. |
| `onStart` | Called when the splash is dismissed. The splash stays up until it settles. Throw to keep it up and show the error. May return a timestamp string to time from. |
| `onComplete(seconds, grid)` | Called once when the grid is filled correctly. |
| `isComplete`, `completionTimeMs` | Show an already-solved puzzle, locked, with its recorded time. |
| `splashTitle`, `splashDescription` | Splash text. |
| `darkMode` | Render dark. The host owns the toggle. |
| `leftNavElements` | Your elements on the left of the actions bar. |

Desktop widths get clue lists and the physical keyboard. Below 768px the virtual
keyboard takes over.

## Building your own screen

`useCrossword` is the solving engine with no UI. `CrosswordGrid`, `ClueList` and
`VirtualKeyboard` are controlled components that draw state and report input.

```tsx
import { useCrossword, CrosswordGrid, ClueList } from "react-xword";

function Preview({ puzzle }) {
  const { state, dispatch, onKeyDown, clues, activeWord } = useCrossword(puzzle, {
    onFilled: ({ correct }) => console.log(correct ? "solved" : "not yet"),
  });
  return (
    <>
      <CrosswordGrid
        board={state.board}
        letters={state.letters}
        cursor={state.cursor}
        highlight={activeWord?.cells}
        checks={state.checks}
        onCellClick={(cell) => dispatch({ type: "select", cell })}
        onKeyDown={onKeyDown}
      />
      <ClueList
        direction="across"
        clues={clues.across}
        activeNumber={activeWord?.direction === "across" ? activeWord.number : null}
        onSelect={(number) => dispatch({ type: "selectWord", direction: "across", number })}
      />
    </>
  );
}
```

Everything that changes a solve is a `SolverAction` handled by the pure
`solverReducer`: `select`, `toggleDirection`, `selectWord`, `nextWord`, `prevWord`,
`move`, `type`, `erase`, `check`, `reveal`, `setLocked` and `load`. `keyToAction`
maps a key press to one. `CrosswordGrid` takes any `board` from `buildBoard(blocks)`,
so a constructor can drive it with its own rules.

## Theming

Every color and font the components draw with is a CSS variable (`--xw-*`),
declared in `src/styles/tokens.css` with a light set and a dark set. The defaults
sit on the outermost crossword element (the solver, or a grid or keyboard used
on its own) with no specificity, so set any variable on `.solver-container`,
`.crossword-wrapper` or `.virtual-keyboard` and yours wins:

```css
.solver-container {
  --xw-cell-active: hotpink;
  --xw-font-number: ui-monospace, monospace;
}
```

Live Diagonal's theme ships with the package:

```tsx
import "react-xword/styles.css";
import "react-xword/themes/livediagonal.css";
```

It defines the brand primitives (`--ld-*`, and `--ld-night-*` for dark) on
`:root` and maps the `--xw-*` variables onto them. The solver's `darkMode` prop
picks night; to follow the system, pass it
`matchMedia("(prefers-color-scheme: dark)").matches` and keep it updated. It
loads its own fonts (Space Grotesk and JetBrains Mono, from @fontsource), so your
bundler needs to resolve CSS `@import`s from packages, as Vite and webpack do.

## How the cursor moves

- Typing into a blank skips to the next blank in the word. Overwriting a letter
  steps one cell.
- Finishing a word moves to the next word that still has a blank, in reading order:
  across, then down, then around again.
- Tab and Shift-Tab go to the next or previous word with a blank. When every word
  is full, they go to the next or previous word.
- Backspace clears the current letter. On an empty cell it steps back and clears
  that one, and from the start of a word it backs into the end of the previous word.
- An arrow key across the current direction turns first, then moves. Clicking the
  cursor cell flips direction.

## Development

```bash
npm install
npx playwright install chromium   # once per machine, for the browser tests
npm run dev        # example app at http://localhost:5173
npm test           # unit tests (Vitest)
npm run test:e2e   # browser tests (Playwright, desktop and mobile)
npm run lint && npm run typecheck
npm run build      # dist/: ESM, CJS, types and styles.css
```

The browser tests drive `examples/` in headless Chromium and compare screenshots
against `e2e/*-snapshots/`. After an intended visual change, run
`npx playwright test --update-snapshots` and look at the new images before
committing them.
