# rd-book-templates

Tag: feature
Milestone: P5
Title: Bug: /next-roadmap-item rd-book-templates
Status: done

## Scope

Redesign program stage `rd-book`, item B12 (Owner 2026-12-05): templates on the Layouts sheet's My templates tab, in the new kit, kit only, new tree `uikit/next/` only. Design: the Studio hand-off `rd-book` (4.6, `04b`) and the Designer spec `rd-book` (§3 rows TemplateCell and LayoutsSheet, §4.6, §5 LS06–LS08, §6 B12, §7 B12). Owner decisions D8 (no interface size), D9 and D10. BookDemo stays as it is (open beside this item).

- [x] `book/TemplateCell/` (`.tsx`, `.css`): a template's tile with its name row 22 tall (name 12 `--ink-2`, the "…" 24 × 22, radius 6, `--ink-2`, `--tint-on` while open, its right edge 4 px outside the tile's) and its menu 176 wide, 6 px under the button, right edges together: `Rename…`, `Duplicate`, a rule, `Delete`; Rename is a field in the name's line (22 tall, radius 6, inset 1.5 px ink, `--surface`, padding 0 6, 12 px ink, text selected, the "…" away): Enter or leaving keeps, Esc and an empty name put the old name back
- [x] `book/demo/templates.ts`, `book/demo/useSheet.ts`: the templates as state: rename, `Duplicate` adds `<name> copy` after it, `Delete` with the toast `“Three tall” deleted` and `Undo` putting it back in its place, `Save as template` adds the spread's frames as `Template 3` (the next free number) on My templates, its name open for typing; the tab's count follows
- [x] `book/LayoutsSheet/`: My templates draws `TemplateCell`s; no templates: the empty state in the tiles' place, `No templates yet` (13.5 / 600) and `Save as template keeps this spread’s frames for other spreads.` (12.5 `--ink-2`), padding 4 18 14; a chip with none: `No templates for 3 photos` (`4 or more photos` for `4+`) with the same line
- [x] `book/demo/SheetDemo.tsx`: the sheet's own toast region above the tray
- [x] Scenarios LS06 `My templates` (`04b`, the menu of `Three tall` open), LS07 `Template renamed` (the field on `Three tall`), LS08 `No templates` (`layouts-shuffle`)
- [x] `e2e/kit-next-book-templates.spec.ts`
- **Browser check:** `/uikit/next/#/full/layouts-shuffle?scenario=My%20templates` at 1440 × 900: the menu of `Three tall` open under its "…"; `Rename…`: the field, type, Enter; `Duplicate`: `Three tall copy` after it; `Delete`: the toast, `Undo` puts it back; `Save as template`: `Template 3` open for typing; `No templates`: the empty state
- **Done when:** `e2e/kit-next-book-templates.spec.ts` green (LS06–LS08) at 1440 × 900: cells 154 × 80.75 at y 173, name row 22 at y 231.75, "…" 24 × 22 at x 1402 with `--tint-on` while open, menu 176 × 107 at (1250, 260), rows 28, the rule; rename field 22 tall, radius 6, Enter / Esc / empty; `Duplicate` and `Save as template` (`Template 3` open for typing); the delete toast and `Undo`; the empty state's words and sizes; the open menu and the empty state checked by paint; sizes ≤ 0.5 px, colours exact; `e2e/kit-next-book-layouts-sheet.spec.ts` and the other `e2e/kit-next-*.spec.ts` green; `pages/rd-book.ts` untouched; `pnpm uikit:build && pnpm uikit:qa:quick` green; `uikit/src/**` untouched
