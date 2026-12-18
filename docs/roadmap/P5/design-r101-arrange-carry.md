# design-r101-arrange-carry

Tag: lite
Milestone: P5
Title: Bug: /next-roadmap-item design-r101-arrange-carry
Status: done

## Scope

Designer parity rd-prod-w2 p1 (Round 101, M303, M304). In Arrange, a tray photo carried over the open spread shows no status line; the kit shows `Drop on a photo to take its place, or on the white of a page to add it` (415 × 28 at 512.5, 68 at 1440 × 900; kit `uikit/src/book/demo/useCarry.ts` `FROM_TRAY`). `Delete spread` in the whole book toasts `Pages 4–5 deleted. Its 2 photos are back in the tray.`; the kit says `Spread deleted. …` (382 × 36 at 529, 740; kit `bookOps.ts` `deletedText`).

- [x] M303: the open spread mounts the cover's `CarryStatus` (reuse, `useCarryLine`) with the kit's `FROM_TRAY` sentence at the table's top centre; it fades out on drop / Esc
- [x] M304: `spreadActions` `deletedWords` says `Spread deleted.` for a pair (photo tail singular / plural kept); single ends keep `Page deleted.`
- [x] Unit tests (`spreadActions.test.ts`, `SpreadHost.test.tsx` or `carryStatus.test.tsx`) and e2e `e2e/polka-arrange-carry.spec.ts` (text, box, paint, gone on drop / Esc, toast text); old `Pages N–M deleted` e2e pins updated
- **Browser check:** 1440 × 900, Arrange, carry a tray tile over the spread: status line text + box 415 ±1 × 28 ±1 at 512.5, 68 ±1, painted; gone after drop and after Esc. Whole book "…" → Delete: toast `Spread deleted. Its 2 photos are back in the tray.`
- **Done when:** the checks above pass; typecheck, deps, knip, lint, stryker ≥85 on touched files, `pnpm test:e2e:changed:quiet` green; PR body lists M303, M304 and every toast caller
- **Hard nos:** no edits under `uikit/**`, `src/polka/editor/frame/Bar*`, `barModel*`, `src/polka/settings/**`, `src/polka/start/**`, `src/shelf/**`, `src/polka/editor/masters/**`, `src/core/spreadParent.ts`, `src/core/text/**`, `src/polka/sample/**`, `src/polka/editor/layouts/**`, `src/polka/editor/slots/Sheet.tsx`
- **UI kit:** `uikit/src/book/demo/useCarry.ts` (`FROM_TRAY`), `BookDemo.tsx` status line, `bookOps.ts` `deletedText`

## Done

`SpreadHost` portals the cover's `CarryStatus` with `FROM_TRAY` into the table beside the `SpreadBar`; `deletedWords` says `Spread deleted.` for a pair (the only prod builder of the delete-spread toast; its callers are the whole book's "…" Delete and Del through `spreadActions.onDelete`). e2e `polka-arrange-carry.spec.ts` pins the line at 512.5, 68, 415 × 28 (painted, gone after Esc and drop) and the toast at 529, 740, 382 × 36 on both paths; stryker 100 on touched lines.
