# polka-kit-single-paper

Tag: feature
Milestone: P5
Title: Bug: /next-roadmap-item polka-kit-single-paper
Status: done

## Scope

`[prep]` KS1 of `rd-prod-w2-1` (spec §3.2, §3.3, §3.4, §5 KS1 row; lane `kit-book`, after K4 #1160, before K5).
No change without the new props: every existing scenario draws what it draws today; no kit e2e edited. Off limits:
`scripts/check-polka-tree.mjs`, `.dependency-cruiser.cjs`, `knip.json`, `src/polka/README.md`,
`src/polka/kitFrame.ts`, `src/polka/kitCover.ts`, `src/polka/kitFinish.ts`, `uikit/src/frame/**`,
`uikit/src/cover/**`, `uikit/src/finish/**`, `src/polka/start/**`, `src/core/**`, `src/editor/**`. K5
(`PhotoInFrame`, `PhotoExtent`, `Carried`) is the next item. D8, D9 apply.

- [x] `PaperBox` prop `side?: "left" | "right"` → `data-side` on `.pk-spread`: one page's box (half the spread),
      the fold's shade cut by it (`right`: `left: -8%; width: 16%`; `left`: `left: 92%; width: 16%`).
- [x] `OnTable` prop `side`: the spread's box found as today; the paper is its half on that side (`W / 2`, at
      `left + W / 2` for `right`).
- [x] `ui/Toolbar` `LayoutThumb` prop `page?: boolean` → `data-page`: 43 × 32, no fold line (`::after`);
      `book/LayoutThumb` passes it.
- **Browser check:** none (no scenario draws a single page until KS2; the kit's spread and thumb e2e specs pass
  unedited).

## Done when

- Component tests: `side="right"` → gutter `left: -8%; width: 16%`, the box a page (half); `side="left"` mirrored;
  `OnTable` paper half at the side; thumb `page` 43 × 32 with no `::after`; markup without the props unchanged.
- `pnpm uikit:typecheck`, `pnpm typecheck`, `pnpm deps`, `pnpm knip`, `pnpm check:polka-tree` green; the kit's
  spread / thumb e2e specs pass unedited; the PR body lists each Spec KS1 line and how it is met.

## Done note

2026-12-14: PaperBox and OnTable take side (one page: box aspect 280 / 210, the fold cut at -8% / 92%, 16% wide; on the table the spread's box found as today, the paper its half); the layout thumb takes page (43 x 32, no fold line), passed by book/LayoutThumb. No door line (no product user yet). Default markup and CSS unchanged; the kit's spread and thumb e2e specs pass unedited.
