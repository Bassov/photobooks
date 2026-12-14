# polka-making-core

Tag: feature
Milestone: P5
Title: Bug: /next-roadmap-item polka-making-core
Status: done

## Scope

`[prep]` P17a of `rd-prod-w2` (spec §11, §13), with a proposal: the engine's side of the book making. Core only,
no UI. No `src/polka/**`, `uikit/**` or `src/editor/projectSession.ts` file is touched.

- [x] `src/editor/session/bookFromFolder.ts`: after `makeBookFromFolder`'s import (and the `makeBookFromFiles`
      seam, the same path), order the book's photos by `capturedAt`; when no photo has a date, by name with the
      product's collator (the filmstrip's "File name" sort); undated photos after the dated ones, by name. Then
      `fillBook` in that order as ONE history-free change (nothing to undo).
- [x] New `src/editor/session/makingStore.ts`: `phase: reading | sorting | placing | done`, `read`, `total`, the
      ids in the order they land in the book. `Skip` marks the show skipped; the reading never stops for it.
- [x] Designer decision: the old tree's `New book` does not fill (old interface frozen); no behaviour change there.
- **Browser check:** none (no UI; P17b `polka-book-making` adds the screen and its e2e).

## Done when

- Unit tests: dated folder → date order; all undated → name order (numeric collator); mixed → dated by date, then
  undated by name; the fill leaves nothing to undo (`getHistorySnapshot().canUndo === false`).
- Phases go reading → sorting → placing → done with `read` reaching `total`; `Skip` during reading does not stop it.
- Existing `bookFromFolder` tests green; `pnpm typecheck`, `pnpm deps`, `pnpm knip` green.

## Done

The fill goes through a new `bookStore.applyBookOpWithoutHistory` (the store had no history-free apply), and the
name order uses a new `galleryView.compareFileNames` over the filmstrip's collator. `projectSession.ts` unchanged.
