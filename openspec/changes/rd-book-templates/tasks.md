## Implementation

- [ ] 1. `demo/templates.ts` operations and `useSheet` template state (rename, duplicate, delete + undo, save as template, counts)
- [ ] 2. `TemplateCell` (name row, "…", menu 176, rename field)
- [ ] 3. `LayoutsSheet` wires `TemplateCell` on My templates and the empty state; `SheetDemo` toast region
- [ ] 4. Scenarios LS06 `My templates`, LS07 `Template renamed`, LS08 `No templates`
- [ ] 5. `e2e/kit-next-book-templates.spec.ts`

## Manual test scenarios

1. LS06: the menu of `Three tall` open under its "…"; Rename… → field, type, Enter keeps; Esc restores.
2. Duplicate → `Three tall copy` after it; Delete → toast, Undo puts it back.
3. Save as template → `Template 3` open for typing.
4. LS08: `No templates yet` in the tiles' place.
