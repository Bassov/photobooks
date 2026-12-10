# rd-book-custom-sheet

Tag: feature
Milestone: P5
Title: Bug: /next-roadmap-item rd-book-custom-sheet
Status: done

## Scope

- [ ] rd-book-1 B23 (spec 2.5, scenario 11) in the new kit's `#/demo` and `#/full/layouts-shuffle`: the Layouts sheet opened on a `Custom` spread presses no tile on either tab, and its `Save as template` line (`.pk-lsheet-acts[data-own]`, gap 10 px) starts with a `Custom` tile (`.pk-lsheet-own`: 75 × 28, radius 3, `0 0 0 2px` ink ring, ink blocks at the spread's frame fractions, `role="img"`, `aria-label="Custom, N frames"`, not a button) and a name (`Custom` 600 12.5px/1 `--ink`; `N frames` 400 11px/1 `var(--font-mono)` `--ink-2`, 4 px apart), the button pushed right (`margin-left: auto`). `Save as template` then stores the spread's real frame boxes (not the layout's) as `Template 3`, opens `My templates` with it pressed and its name open for typing, the line holds the button alone again, the bar's first tile keeps its drawing and is named after the template (a rename renames it); the paper does not change and no toast shows. The tie lives as long as the sheet's templates (until leaving to Design). New scenario 11 `Layouts sheet, custom` (`book/scenarios/layouts-shuffle/10-custom-sheet.ts`). Unit test: `uikit/next/src/book/demo/custom.test.ts` (saved template boxes equal the spread's `made.layers` boxes).
- **Browser check:** `e2e/kit-next-book-custom.spec.ts` at 1440×900: `Layouts sheet, custom` — no tile `data-selected` on either tab; tile 75 × 28 at the line's x + 18, name 10 px after it with the §4 fonts and colours, button's right edge at the line's right − 18; `Save as template` → tab `My templates 3`, `Template 3` editable, its tile has 10 blocks and is `data-selected`, the line holds the button alone at x + 18, the bar's first thumb labelled `Template 3`, the paper still has ten frames, no toast, no console error. Old specs `kit-next-book-layouts-bar`, `-layouts-sheet`, `-templates`, `-r68-sheet-ring` pass unedited.
