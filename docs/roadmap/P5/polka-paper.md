# polka-paper

Tag: feature
Milestone: P5
Title: Bug: /next-roadmap-item polka-paper
Status: done

P09p of the Designer Spec `rd-prod-w2` §5 (with `rd-prod-w2-1` §6): the product's spread paper on the kit's
`PaperBox` and `Slot`. Lane `paper`, after K4 and K5 (#1173). Kind `[prep]` with a proposal.

## Scope

- [x] `src/render/SpreadView.tsx` + `.css`: prop `chrome?: "old" | "none"`, default `old` (old tree unchanged, its tests unedited). `none` draws what prints only: no empty-frame sign, no missing hatch, no override badge, no selection, no fold picture, no page shadow, and reads none of the old token names for them; names it still needs for what prints get their value on the element by style.
- [x] `src/polka/editor/paper/Paper.tsx`: the kit's `PaperBox`, inside it `SpreadView chrome="none"` (`thumb` for a cell), over it one kit `Slot` per empty, missing or waiting frame at the frame's box; `paper/frames.ts` (resolved frames → kit `Frame` fractions and angle); `paper/usePaper.ts` (snapshot and picture tiers: `subscribeSpread`, `thumbCache`, `tierDisplay`); `paper/PaperPhoto.tsx` (one frame's photo by the same path at any opacity, uncut); `paper/paper.css` (`po-` only).
- [x] A waiting frame is the kit's waiting `Slot`; no tone → the `Picture`'s own ground. A single page: the box is half the spread's width on its own side of the fold (page 1 right, the last page left; `getSinglePageSide`; a one-spread book is page 1, right).
- [x] Musts (`src/polka/editor/paper/*.test.tsx`, `e2e/polka-paper.spec.ts` through a test page of the tree): W1 the photo's pixels equal the old tree's at the same size; empty and missing equal the kit `Slot` of `missing-files` "01" (rect, ground, sign 18 × 18); W2 a turned frame, a style and a text frame drawn; W3 no `var(--…)` of the old token file read inside `.po-paper`; W4 a Cyrillic title in `Inter Variable` (D9); W5 (D8) saved size 150 %: rects unchanged (the saved size still exists on main).
- **Lane:** only `src/render/SpreadView.*`, new `src/polka/editor/paper/**`, `e2e/polka-paper.spec.ts` and the test page's one-line hook. Not `kitBook.ts`, `check-polka-tree.mjs`, `.dependency-cruiser.cjs`, `knip.json`, `src/polka/README.md`, `uikit/**`, `src/core/**`, `src/editor/**`, other `src/polka/editor/**`, `PolkaApp.tsx`. A missing door line is named in the PR body; nothing is imported past the door.
- **Done when:** `pnpm typecheck`, `pnpm deps`, `pnpm knip`, `pnpm check:polka-tree` green; old SpreadView tests unedited and green; W1–W5 pass; the PR body lists each line and Must and how it is met, and which old names `chrome="none"` still needs.
- **Browser check:** `?ui=polka` with the paper test page (`VITE_TEST_FIXTURES=1`): the new paper beside the old one, same photo pixels, no chrome.

## Done

- `SpreadView chrome="none"` keeps `--paper`, `--ink`, `--muted-foreground` on its root; `paper/**` with a `testing/` test page. `kitBook.ts` has no `PaperBox` / `Slot` line yet, so `Paper` takes them by `parts`; the Slot's ground and 18 × 18 sign wait for the door (W1 checks the rects and the page under them). e2e W1–W5 7/7.
