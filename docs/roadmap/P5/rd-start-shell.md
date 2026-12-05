# rd-start-shell

Tag: lite
Milestone: P5
Title: Bug: /next-roadmap-item rd-start-shell
Status: done

## Scope

Redesign program stage `rd-start`, item S1 (Owner 2026-12-05): the Start screen's shell and the first run in the new kit, kit only, new tree `uikit/next/` only. Design: the Studio hand-off `rd-start` (4.7 the 800 headings; screens `01-start-empty`, `01-start-library`), the Designer spec `rd-start` (1 sources, 2 tree, 3 the rows StartScreen / StartBar / FirstRun / EmptyBook / Steps / SampleLine, 4.1, 5, 6 S1, 7 S1). Owner decisions D8 (no interface size), D9 (no Cyrillic in the new typefaces, no walkthrough) and D10 (D10.5, D10.11).

- [ ] `uikit/next/src/start/`: `StartScreen` (container `start`, `cqw` / `cqh`, nothing `position: fixed`), `StartBar` (logo, the "…" without a menu yet; `menu={false}` logo alone), `FirstRun`, `EmptyBook` (three prints, `lifted`), `Steps` / `Step` (`now`, `later`, `done`, `one`), `SampleLine` (`flush`)
- [ ] Sample library (`start/demo/`): the nine books with their covers (`uikit/next/public/start/covers/<slug>.jpg`, q86), the folders `Polka` and `Albums`, the three prints beside the covers; Credits notes where the Start covers and prints come from (the series rows are already there)
- [ ] Scenarios: `start/scenarios/<feature>/<nn>-<name>.tsx` collected by `import.meta.glob`, ordered by number; `&still=1` keeps the starting state (no transitions, no timers); `open-save-project` A01 `First run`, A02 `Library chosen` (A01's button leads to A02, `Change` swaps the folder to `Albums`)
- [ ] `pages/rd-start.ts` rewritten once: screen `start` "Start", features `open-save-project` (built, notes), `recents-home`, `unsupported-browser` (not built yet)
- [ ] `e2e/kit-next-start-shell.spec.ts`
- **Browser check:** `/uikit/next/#/full/open-save-project?scenario=First%20run` and `…Library%20chosen` at 1440 × 900: bar, book, prints, steps; the yellow button of A01 turns the screen into A02; `Change` shows `Pictures / Albums`; `#/feature/open-save-project` shows the demo and notes; `#/credits`
- **Done when:** `e2e/kit-next-start-shell.spec.ts` green (spec 3 StartBar / FirstRun / EmptyBook / Steps numbers in A01 and A02 at 1440 × 900, sizes ≤ 0.5 px, colours exact; h1 weight 800; A01's button leads to A02; `Change` swaps the folder; fonts self-hosted, no outside request; the empty book and prints checked by paint; Credits shows the series rows and the Start note); existing `e2e/kit-next-*.spec.ts` green; `pnpm uikit:build && pnpm uikit:qa:quick` green; `uikit/src/**` and `uikit/scripts/qa.mjs` untouched
