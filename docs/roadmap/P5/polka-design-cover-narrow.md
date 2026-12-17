# polka-design-cover-narrow

Tag: feature
Milestone: P5
Title: Bug: /next-roadmap-item polka-design-cover-narrow
Status: done

## Scope

`[feature]` P29 of `rd-prod-w3` (§11 P29; w5 row "Cover and endpapers in Design"). Lane `design`. With the Cover or
an endpaper open the mode switch reads Design and the screen is wave 5's own (its bar, the full tray, no inspector,
no Design tools); the pager runs Cover, Front endpaper, the spreads, Back endpaper. D8: no interface size. D9.
Off limits: `src/polka/cover/**`, `src/polka/kitDesign.ts`, `src/polka/editor/design/{select,move,draw}/**`,
`src/polka/editor/frame/status.ts`, `scripts/check-polka-tree.mjs`, `src/polka/editor/design/panel/slots/**`,
`src/polka/editor/design/slots/slots.test.ts`, `src/site/**`, `e2e/site-*.spec.ts`, `playwright.config.ts`,
`uikit/**`.

- [x] `src/polka/editor/design/cover/coverInDesign.ts` + unit tests: Design's pager on a spread runs P36b's walk
      (Previous on the first spread → the front endpaper or the Cover, Next on the last → the back endpaper); wired
      into Design's bar.
- [x] `e2e/polka-design-cover.spec.ts`: N1 "The Cover in Design", "The Endpaper in Design" equal the kit (frame,
      table, tray, bar geometry ≤ 0.5 px; no inspector painted); N2 "On to a spread": the arrow from the front
      endpaper opens the first spread in Design with the panel; N3 `I` on the Cover changes no pixel and the panel
      shows on the spread.
- **Browser check:** `?ui=polka&testLibrary`, open the Cover, Design: Cover screen, full tray, no inspector; Next →
  Front endpaper → pages 1 in Design with the Spread panel; Previous → Front endpaper.

## Done when

N1–N3 each held by a test in `e2e/polka-design-cover.spec.ts`; `pnpm typecheck`, `pnpm lint`, unit tests for
`coverInDesign.ts` green; `git diff --name-only origin/main` shows no `src/polka/cover/**` file.

## Done

The Cover and endpaper screens in Design were already wave 5's on main (EditorScreen shows Design only on a
spread); the gap was Design's pager stopping at the first and last spread. `useDesignPager` runs P36b's walk from
Design's bar (wired in `DesignBar.tsx`, not `DesignHost.tsx`: the host only passes `spreadId`). `turnPager` is now
private to `usePick.ts`. e2e N1–N3 against the kit's DV01–DV03.
