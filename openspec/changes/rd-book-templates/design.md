## Decisions

1. `TemplateCell` is the whole cell: the sheet passes the tile, the cell adds the name row; the "…" is `IconButton` sized 24 × 22 in the cell's CSS; the menu is `FloatingPopover` `bottom end`, offset 6, with `Menu standing width={176}`.
2. Rename is a native input in the name's line: Enter / blur keep, Esc or empty restore.
3. Template operations are pure functions in `demo/templates.ts`; `useSheet` holds the list, seeded by `SheetStart` (`templates`, `menu`, `naming`).
4. `SheetDemo` owns a `ToastQueue` + `ToastRegion` above the tray; `useSheet` gets a `notify` callback.
5. `Save as template` saves what the spread shows, opens My templates (chip back to Any if it would hide it) and the new name for typing.

## Touch-set & Test Plan

| File                                                            | Why                |
| --------------------------------------------------------------- | ------------------ |
| `uikit/next/src/book/TemplateCell/TemplateCell.tsx`             | new cell           |
| `uikit/next/src/book/TemplateCell/TemplateCell.css`             | its numbers        |
| `uikit/next/src/book/LayoutsSheet/LayoutsSheet.tsx`             | cells, empty state |
| `uikit/next/src/book/LayoutsSheet/LayoutsSheet.css`             | empty state sizes  |
| `uikit/next/src/book/demo/templates.ts`                         | pure operations    |
| `uikit/next/src/book/demo/useSheet.ts`                          | template state     |
| `uikit/next/src/book/demo/SheetDemo.tsx`                        | toast region       |
| `uikit/next/src/book/scenarios/layouts-shuffle/06-templates.ts` | LS06–LS08          |
| `e2e/kit-next-book-templates.spec.ts`                           | checks             |
| `docs/roadmap/P5/rd-book-templates.md`                          | item scope         |

- Reuse: `IconButton`, `Menu`, `MenuItem`, `MenuRule`, `FloatingPopover`, `EmptyState`, `ToastQueue`, `ToastRegion`; tokens `--ink-2`, `--tint-on`, `--surface`.
- e2e only (kit demo): LS06 boxes + menu paint, LS07 field keys, duplicate, delete + Undo, save, LS08 empty state + paint.
