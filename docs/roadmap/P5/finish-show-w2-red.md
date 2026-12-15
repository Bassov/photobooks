# finish-show-w2-red

Tag: lite
Milestone: P5
Title: Bug: /next-roadmap-item finish-show-w2-red
Status: done

## Scope

- [x] `e2e/polka-finish-show.spec.ts` W2 ("the first page's cell of the whole book scrolled to the middle of its scrollport") checks the real whole book (P11b, #1234) instead of an injected stand-in: `reveal` (`src/polka/finish/reveal.ts`) takes the first `Whole book` section, which is the product's own flatplan, so the stand-in never scrolled (distance 975 px). Same Must: the named cell centred in its scrollport (< 1 px), the window not scrolled; plus the plan scrolled and the cell painted at its middle.
- **Browser check:** `pnpm exec playwright test e2e/polka-finish-show.spec.ts e2e/polka-finish-sheet.spec.ts`

## Done

W2 was red since its own merge (#1237, 2bd20c75): its branch predated #1234, which mounts the real whole book; `reveal.ts` is right and unchanged.
