# rd-frame-preview-book

Tag: lite
Milestone: P5
Title: Bug: /next-roadmap-item rd-frame-preview-book
Status: done

## Scope

Redesign program stage `rd-frame`, item R10 (Owner 2026-12-05): wiring only, kit only, new tree `uikit/next/` only. Spec `rd-frame` §4.9, §5 A16, §7 R10; spec `rd-shelf` §4.7 wins for the wiring. Depends R9 `rd-frame-preview` and rd-shelf H10 `rd-shelf-preview` (both merged). Owner decisions D8 (no interface size), D9 and D10.

- [x] `uikit/next/src/frame/demo/FrameDemo.tsx` mounts rd-shelf's `PreviewBook` (as is) in `PreviewHost`'s slot and passes `onOpenBook` (the book's handle `open()`); `PreviewBook` draws its own hint under the book, so the strip's `hint` stays empty
- [x] `frame/Preview/`: `PreviewHost` gains `onOpenBook` (passed to `Preview`); `book` is required; the "Not built yet" `EmptyState` slot is gone and `Open the book` is on
- [x] Scenario A16 `Preview` comment; `e2e/kit-next-frame-preview.spec.ts`
- **Browser check:** `/uikit/next/#/full/editor-chrome-toolbar?scenario=Whole book` at 1440 × 900: the bar's Preview opens the layer with the book turned 24° in the hand; `Open the book` opens the reader with `Close the book` and no `Copy link`; Esc returns the book to the hand, a second Esc closes the Preview and the bar's Preview button has focus
- **Done when:** `e2e/kit-next-frame-preview.spec.ts` green: A16 no longer expects "Not built yet"; the book paints in the slot (paint check once), `Open the book` enabled and opens the reader with `Close the book` and no `Copy link`; Esc steps back reader → Preview → editor with focus on the Preview button; `e2e/kit-next-shelf-preview.spec.ts` and the other `e2e/kit-next-*.spec.ts` green; `pnpm uikit:build && pnpm uikit:qa:quick` green; `uikit/src/**` untouched
