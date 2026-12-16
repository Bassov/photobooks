# polka-whole-book-carry

Tag: feature
Milestone: P5
Title: Bug: /next-roadmap-item polka-whole-book-carry
Status: done

## Scope

`[feature]` P11c of `rd-prod-w2` §7 (Musts B5, B6) with `rd-prod-w2-1` §3.6 (the ends keep their places). UI ref kit
`spread-list-panel` "Spread carried", `single-pages` "Spread carried to the start". Lane `plan`. Off limits:
`src/core/**`, `uikit/**`, `scripts/check-polka-tree.mjs`, `.dependency-cruiser.cjs`, `knip.json`, `EditorScreen.*`,
`src/polka/cover/**`, `src/polka/editor/design/**`, `src/shelf/**`, `src/polka/start/**`.

- [ ] `src/polka/plan/useSpreadCarry.ts` (+ unit test): a spread carried by its label row over the book store; drop
      → `moveSpread` (one undo step); Esc returns; a single first or last page is not carried, no gap before page 1
      or after the last page.
- [ ] `src/polka/plan/PlanHost.tsx`: the hook wired into the kit `Plan` (Arrange), master tags unchanged.
- [ ] `e2e/polka-whole-book-carry.spec.ts`: B5. `e2e/polka-whole-book-perf.spec.ts`: B6.
- **Browser check:** `?ui=polka&testLibrary`, Arrange: carry a spread by its label row, the yellow line between
  cells, drop moves it, Undo puts it back, Esc returns; page 1 and the last page do not lift.

## Done when

- Typecheck, deps, knip, `pnpm check:polka-tree`, unit tests and stryker ≥ 85 on own files green; the two new e2e
  specs cover B5, B6; `e2e/polka-whole-book.spec.ts` and the master-tags specs still green; PR body lists each Must
  with its test.
