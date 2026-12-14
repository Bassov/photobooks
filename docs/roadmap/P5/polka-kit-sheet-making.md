# polka-kit-sheet-making

Tag: feature
Milestone: P5
Title: Bug: /next-roadmap-item polka-kit-sheet-making
Status: done

## Scope

`[prep]` K6 of `rd-prod-w2` (spec §2 R1, §3 K6 row; lane `kit-book`, after K3, K4, KS1 #1168, K5 #1173), with KS5
`polka-kit-page-tiles` of `rd-prod-w2-2` (§3.1–§3.3, §7 KS5 row) folded in (same files; the Spec allows it). No
change without the new props: every existing scenario draws what it draws today; no kit e2e edited. Off limits:
`scripts/check-polka-tree.mjs`, `.dependency-cruiser.cjs`, `knip.json`, `src/polka/README.md`, `src/polka/**`
other than `kitBook.ts`, `uikit/src/frame/**`, `uikit/src/cover/**`, `uikit/src/settings/**`,
`uikit/src/book/SpreadPaper/**`, `PhotoInFrame/**`, `PhotoExtent/**`, `Carried/**`, `src/render/**`, `src/core/**`,
`src/editor/**`. KS2/KS6 (`demo/useSheet.ts` behaviour, `pageLayouts.ts`, single-sheet scenarios) are later items.
D8, D9 apply.

- [x] K6: new `LayoutsSheet/sheet.ts` (the `Sheet` interface: values and callbacks, no hook); new
      `LayoutsSheet/words.ts` (`customName`, `framesWord`); `LayoutsSheet.tsx` takes a `Sheet`; new `Making/timing.ts`
      (the constants `Making.tsx` reads from `demo/making.ts`); `Making.tsx` (`MakingPhoto.tone` in place of
      `cover/photoTone`). `demo/useSheet.ts`, `demo/custom.ts`, `demo/making.ts` re-export; `MakingDemo.tsx` moves to
      `book/demo/`.
- [x] KS5: `Sheet` gains optional `page` and `saveOff`; `words.ts` gains `chipsName(page)` and `noTemplates(page,
none, photos)` (§3.1 table); `LayoutsSheet.tsx` §3.3 (`data-page` on `.pk-lsheet-tiles` and `.pk-lsheet-own`,
      the chips' name and empty-state words from `words.ts`, `Save as template` off on `saveOff`);
      `LayoutsSheet.css` §3.2's seven `[data-page]` rules.
- **Browser check:** none (no product user yet; the kit's layouts-sheet and making e2e specs pass unedited).

## Done when

- Component tests: `LayoutsSheet` driven by a plain `Sheet` object (no hook); `page` → `data-page` on the tiles and
  the own picture, group `Photos on the page`, the four empty-state rows of §3.1; `saveOff` on a pair and on a page
  → `aria-disabled="true"`, `onPress` not called; without both props the markup equals today's snapshot; `Making`
  draws `MakingPhoto.tone` and reads `timing.ts`.
- `pnpm uikit:typecheck`, `pnpm typecheck`, `pnpm deps`, `pnpm knip`, `pnpm check:polka-tree` green; the kit e2e
  specs that `git grep -l` in `e2e/` finds for the LayoutsSheet / Making classes pass unedited; the PR body lists
  each Spec K6 and KS5 line and how it is met.

## Done note

2026-12-14: LayoutsSheet takes a plain `Sheet` (`sheet.ts`) and its words from `words.ts`, with no `demo/` import;
`page` marks the tiles and the own picture `data-page` (§3.2's seven rules), names the chips and the empty state for
a page; `saveOff` turns `Save as template` off (`aria-disabled`, the Button's off look). Making reads `timing.ts` and
each photo's `tone`; MakingDemo moved to `book/demo/` and passes the sample tone. Without the new props the markup
equals the snapshot taken from the pre-change file; the kit's sheet and making e2e (11 specs, 65 tests) pass
unedited. No door line: T1 holds `kitBook.ts` to `BOOK_MODULES` (check-polka-tree off limits).
