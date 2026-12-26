# Working on react-xword

React components for solving ipuz crosswords. miniword and the livediagonal admin
both depend on it, so a change here ships to players.

## Before you open a pull request

There is no CI. Run the gates locally and only open the PR when all of them pass:

```bash
npm run check
```

That runs, in order:

1. `npm run lint`: ESLint, including the React hooks rules
2. `npm run typecheck`
3. `npm test`: unit tests on the solver core (Vitest)
4. `npm run build`: the library build and type declarations
5. `npm run test:e2e`: Playwright in headless Chromium, desktop and Pixel 7, with
   screenshot comparisons

On a new machine, run `npx playwright install chromium` once first. It needs no
root.

Run `npm audit` too when you change dependencies. It should report 0 vulnerabilities.

### Screenshots

A screenshot failure means the rendering changed. If you didn't intend the change,
fix the code. If you did, run `npx playwright test --update-snapshots`, open the new
PNGs in `e2e/solver.spec.ts-snapshots/` and look at them before committing.
Failed runs leave the expected, actual and diff images in `test-results/`.

### Hosts

If you change a public export or a `CrosswordSolver` prop, check the hosts as well.
Install the branch into a scratch copy of miniword and run its build. Note any
breaking change for callers in the PR bullets.

## Layout

- `src/core/`: pure logic with no React. `board.ts` builds words and numbering from
  a block map. `solver.ts` holds the reducer that every change to a solve goes
  through. Behavior changes belong here, with a unit test.
- `src/hooks/useCrossword.ts`: the reducer wired to React.
- `src/components/`: `CrosswordGrid`, `ClueList` and `VirtualKeyboard` are
  controlled components. `CrosswordSolver` composes them into the full experience.
  Keep its props stable, because hosts depend on them.
- `src/styles/tokens.css`: every `--xw-*` variable, light and dark, on
  zero-specificity `:where()` selectors so host themes override them. Component
  CSS uses the variables and never a literal color.
- `src/themes/livediagonal.css`: the Live Diagonal brand (`--ld-*`, the one
  source for the admin and Miniword) and its mapping onto `--xw-*`. It is
  exported as `react-xword/themes/livediagonal.css` straight from `src/`, with
  no build step. A brand change here reaches both hosts when they bump the tag.
- `examples/`: the dev app and the host the browser tests drive. `?complete=1`,
  `?dark=1`, `?bare=1` (a lone grid) and `?theme=livediagonal` switch modes,
  and `window.__xw` records starts and completions.

## Conventions

- Conventional commits: `feat:`, `fix:`, `refactor:`, `test:`, `docs:`, `chore:`,
  `build:`, with `!` for breaking changes.
- PR title: one action line for the main impact. PR body: action bullets in the
  same style, with breaking changes and QA steps (`test:`) as bullets. Nothing else.
- No global DOM lookups (`document.getElementById` and the like). Several grids can
  share a page.
