## Decisions

1. `SpreadView` `chrome="none"`: no controls, overlay, placeholders, fold or page shadow. It keeps three old names, set on its root: `--paper` (page colour), `--ink` (folio, `TEXT_COLOR`), `--muted-foreground` (caption, `CAPTION_COLOR`). `--cam-scale` is read by chrome only.
2. `paper/frames.ts` (pure): resolved items → kit `Frame` fractions of the resolved spread (one page wide for a single page), angle, kind (`photo | empty | missing | waiting | text`).
3. `paper/usePaper.ts`: `ConnectedSpreadView`'s store reads (snapshot, tiers, thumbs, relink; tier hold at zoom 1), `side` (`getSinglePageSide`; a one-spread book → `right`), `pageLabel`.
4. `Paper.tsx`: the kit's `PaperBox` and `Slot` by `parts` until the door opens. A single page is a half-width box on its side. A waiting slot has no `tone`.
5. `PaperPhoto.tsx`: SpreadView's crop/turn math, unclipped, at `opacity`.
6. Test page in `paper/testing/` (test support: `PaperTestPage.tsx`, `paperTestApi.ts`, `paperTestBook.test-helpers.ts`), imported by one `VITE_TEST_FIXTURES` line in `mountPolka.tsx`; the import sets `window.__polkaPaper`.

## Touch-set & Test Plan

- Files: `src/render/SpreadView.{tsx,css}`, `src/polka/editor/paper/{Paper.tsx,frames.ts,usePaper.ts,PaperPhoto.tsx,paper.css}`, `src/polka/editor/paper/testing/PaperTestPage.tsx`, `src/polka/editor/paper/testing/paperTestApi.ts`, `src/polka/editor/paper/testing/paperTestBook.test-helpers.ts`, `src/polka/mountPolka.tsx` (one line), `e2e/polka-paper.spec.ts`. No gate config edits.
- UI: kit `PaperBox`, `Slot` (by `parts`); `paper.css` `po-` only, no tokens. `ui-review` is light: a test page, no new look.
- Tests: unit per file (`SpreadView.none.test.tsx` new; old tests unedited). e2e: the roadmap's W1–W5 (happy: W1's photo; empty: W1's empty and missing slots; interact: W5). No scrollport in scope.
