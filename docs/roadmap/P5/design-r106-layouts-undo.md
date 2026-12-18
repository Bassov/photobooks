# design-r106-layouts-undo

Tag: lite
Milestone: P5
Title: Bug: /next-roadmap-item design-r106-layouts-undo
Status: done

## Scope

Designer parity rd-prod-w2 p2 (Round 106, M315): in the polka editor two `Shift ]` (400 ms or 2500 ms apart) were undone by one Ctrl Z; the kit undoes one step per press. Cause: the cycle keys give every press on a spread the history key `cycleLayout:<spreadId>` (D5, the old Pages-mode pill's "a run of presses is one step"), and `recordStep` folds equal keys into the newest step. Polka now installs the keys with `each`: every press is its own step named by the op, as a row tile press, Shuffle and the sheet are. The old editor keeps `run` (layout-geometry spec unchanged).

- [x] `cycleLayout` / `installLayoutCycleKeys` take `steps: 'run' | 'each'`; polka `useLayoutsBar` passes `each`, `EditorFrame` and the pill `run`
- [x] Unit tests: `each` = one step per press (`layoutCycle`, `installLayoutCycleKeys`, `useLayoutsBar`)
- [x] e2e `polka-layouts-row`: two `Shift ]` 400 / 2500 ms apart, Ctrl Z → the first press's layout, Ctrl Z → the original, Ctrl Shift Z redoes one step each
- **Browser check:** polka spread 2–3, `Shift ]` twice, Ctrl Z → `Offset pair` (the layout after the first press)
- **Done when:** one undo step per layout change in e2e (400 ms and 2500 ms apart), all callers listed in the PR body; typecheck, deps, knip, lint, stryker ≥85 on touched files, `pnpm test:e2e:changed:quiet` green
- **Hard nos:** no edits under `src/polka/editor/making/**`, `src/polka/sample/**`, `src/editor/session/**`, `src/polka/editor/design/**`, `src/polka/cover/**`, `uikit/**`, `src/polka/editor/tray/**`, `.github/**`; sheet order unchanged (Q-54)
