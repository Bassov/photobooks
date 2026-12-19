# design-r134-sheet-said-pager

Tag: lite
Milestone: P5
Title: Bug: /next-roadmap-item design-r134-sheet-said-pager
Status: done

## Scope

- [x] **M354** (Designer parity rd-prod-w2 p8, Round 134; follows #1409 M351): in Polka Arrange with the Layouts sheet open and the status line `Already in My templates as “…”` standing, a turn of the spread (pager next / previous, its keys, a jump from the whole book or the plan, a walk, an Undo that opens another spread) drops the sentence in the turn itself: none in the new spread's first frame, none later, none on the way back. The sheet keeps open, tab, chip and the contact grid across the turn (rd-prod-w2-2 §5). Leaving to `Whole book` already closes the sheet with its sentence (Designer: stays).
- Touch-set: `src/polka/editor/layouts/useSheet.ts`, `src/polka/editor/layouts/useSheet.test.tsx`, `e2e/polka-layouts-sheet.spec.ts`.
- **Browser check:** `/?ui=polka&testLibrary`, pages 18–19, `All layouts`: Save as template, Enter, Save as template again → status line `Already in My templates as “Template 1”`; `Next spread` → no line on 20; `Previous spread` → still none, tab `My templates` kept.

## Done when

After a pager turn with the sentence standing, `pk-table-status` is absent in the first frame on the new spread, in every frame of the next 2 s and after the pager's return; M351 behaviours unchanged (unit + e2e Y12). Unit test for `said` cleared on the spread change; e2e Y13 in `e2e/polka-layouts-sheet.spec.ts`; A green; `pnpm test:e2e:changed:quiet` green.

## Done note

`useSheet`'s store watches the view (`subscribeView`) while a sentence stands and drops `said` once the view's spread is no longer the one it was said on, synchronously in the turn, so every path that calls the view's `open` / `back` / `openCover` / `openEndpaper` / `resetView` is covered without a per-caller clear. Unit `M354` in `useSheet.test.tsx` (a frame pick keeps it; a turn drops it; tab kept; the way back brings none); e2e Y13 (first rAF after `Next spread` has no `.pk-table-status`, no ink in the line's box, 0 frames with it over 2 s, none after `Previous spread`); Y13 fails with the watch disabled.
