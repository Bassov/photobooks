# design-r136-kit-template-id

Tag: lite
Milestone: P5
Title: Bug: /next-roadmap-item design-r136-kit-template-id
Status: done

## Scope

- [x] **M356** (Designer parity rd-prod-w2 p9, Round 136; kit only, prod is the reference): in the kit book demo with the Layouts sheet open, `Save as template` on a pair, the pager to the next pair, another layout, `Save as template` gives a second template with its own id (`Template 1, Template 2` as prod numbers them; the kit's sample `Template 3, Template 4`), its name field open and focused; `Delete` on it removes only it. The book's templates and the template id count live above the spread's keyed frame (`BookDemo`), and a new id is one no template of either list has.
- [x] **Delete toast across the turn** (Designer p9): the toast queue lives above the keyed frame, so `“…” deleted` `Undo` stays through the pager's turn and Undo puts the template back on the next pair.
- [x] **Leaving the spread closes the sheet** (Designer p8): `Whole book` with the status line standing, then the same pair: the sheet closed, no status line.
- Touch-set: `uikit/src/book/demo/useSheet.ts`, `uikit/src/book/demo/useSheet.test.ts`, `uikit/src/book/demo/BookDemo.tsx`, `e2e/kit-next-book-templates.spec.ts`.
- **Browser check:** `/uikit/#/full/spread-list-panel?scenario=Book`, double-click the fourth cell, `All layouts`, `Save as template`, Enter, pager next, All → `Offset pair`, `Save as template` → `Template 4` field focused; Delete it → only it goes; pager next with the toast up → Undo restores; `Whole book` → the same cell → sheet closed.

## Done when

e2e `M356` (three checks) in `e2e/kit-next-book-templates.spec.ts` green; existing kit sheet/template checks unchanged; unit tests for `freshId` and the shared lists across two mounts; A green; `pnpm uikit:build` + kit typecheck green; `pnpm test:e2e:changed:quiet` green.

## Done note

`BookDemo` holds a `SheetBook` (the two template lists, null until first changed, and the `made` count) and the toast queue above the keyed `BookFrame`; `useSheet` reads and writes the book's lists through `held.book` (its own state otherwise, as `SheetDemo`), and `freshId` skips any id either list has. `useLeaveSpread` calls `sheet.close()` in the render that leaves the spread; the frame's `LAYOUT_GONE` toast (an Undo of that frame's Arrange) closes with the frame now that the queue outlives it. e2e `M356` (three checks) fails on main's kit code and passes here; unit `freshId` + two mounts sharing the book (Undo after unmount restores).
