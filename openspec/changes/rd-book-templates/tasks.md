## Implementation

- [x] 1. `demo/templates.ts` operations and `useSheet` template state (rename, duplicate, delete + undo, save as template, counts) — e2e LS06 Duplicate / Delete / Save tests, commit 692135f8
- [x] 2. `TemplateCell` (name row, "…", menu 176, rename field) — e2e LS06 boxes + paint, LS07 field
- [x] 3. `LayoutsSheet` wires `TemplateCell` on My templates and the empty state; `SheetDemo` toast region — e2e LS08, Delete toast + Undo
- [x] 4. Scenarios LS06 `My templates`, LS07 `Template renamed`, LS08 `No templates` — `scenarios/layouts-shuffle/06-templates.ts`
- [x] 5. `e2e/kit-next-book-templates.spec.ts` — 7 passed; `kit-next-book-layouts-sheet.spec.ts` green beside it

## Manual test scenarios

1. LS06: the menu of `Three tall` open under its "…"; Rename… → field, type, Enter keeps; Esc restores.
2. Duplicate → `Three tall copy` after it; Delete → toast, Undo puts it back.
3. Save as template → `Template 3` open for typing.
4. LS08: `No templates yet` in the tiles' place.

manual-qa: N/A for the kit (the agent's manual-qa drives the product editor only); the four scenarios are driven with a real pointer and keyboard in `e2e/kit-next-book-templates.spec.ts` (OK, 7 passed) and `pnpm uikit:qa:quick` (OK, 63 passed).
