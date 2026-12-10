## Decisions

1. `ArrangeState.chosen?: Layout` is the layout kept in the bar, by Shuffle or in the sheet (none: the spread's own). `useArrange.choose(layout, name)` commits it as one Undo step and lets the selection go; Undo/Redo restore it like the photos.
2. `useLayouts` takes the kept layout and an `onKeep` instead of its own `kept` state; Shuffle steps from it. Hover preview stays local.
3. `useSheet` takes an optional `held` (`layout`, `keep`): with it, the pressed tile and `Contact sheet` follow the held layout and a pick or `Apply` goes through `keep`. Without it (SheetDemo) nothing changes.
4. `EditorFrame` gets a `beside` slot after the table (the sheet narrows the table as SheetDemo's portal did). `SpreadBar` gets `onAllLayouts` + `allLayoutsOn` (`aria-pressed`).
5. BookFrame owns the sheet (closed at start); Esc or Close closes it and focuses `All layouts`. `BookStart.sheetBeside` (SheetDemo) leaves the button to SheetDemo: one sheet on the feature page.
6. UI: reuses `LayoutsSheet` and existing kit tokens, no new ones; skill `ui-review` applies.

## Touch-set & Test Plan

| File                                               | Why                           |
| -------------------------------------------------- | ----------------------------- |
| `uikit/next/src/frame/SpreadBar/SpreadBar.tsx`     | All layouts handler + pressed |
| `uikit/next/src/frame/EditorFrame/EditorFrame.tsx` | `beside` slot                 |
| `uikit/next/src/book/demo/BookDemo.tsx`            | sheet, chosen layout, Esc     |
| `uikit/next/src/book/demo/useArrange.ts`           | `chosen`, `choose`            |
| `uikit/next/src/book/demo/useLayouts.ts`           | controlled kept               |
| `uikit/next/src/book/demo/useSheet.ts`             | `held`                        |
| `uikit/next/src/book/demo/SheetDemo.tsx`           | `sheetBeside`                 |
| `e2e/kit-next-demo-fix-all-layouts.spec.ts`        | new e2e                       |

- Reuse: `LayoutsSheet`, `useSheet`, rd-frame history.
- Tests: e2e: empty (no sheet), happy (tile changes boxes, paint on top), interact (Esc + focus, Shuffle/bar/sheet → Undo, Redo); `kit-next-book-layouts-*`, `kit-next-book-templates` as regression.
