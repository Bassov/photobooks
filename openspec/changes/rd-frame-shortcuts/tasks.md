## Implementation

- [ ] 1. `shortcuts.ts`: the 28 rows in `02d`'s order and groups, `capsFor` (macOS glyphs, ⌥ ⇧ ⌘), `isMac` (`platform=mac`)
- [ ] 2. `ShortcutsSheet` + CSS: scrim in the frame, sheet box, three columns, two under 1100, scrolling middle part, ×, Esc, scrim click, focus
- [ ] 3. Top bar: open state, the menu's `Shortcuts` row, `?` (not in a field), focus back to the opener; `BarStart.shortcutsOpen`
- [ ] 4. Scenario A13 `13-shortcuts.tsx`; shell spec's scenario pins 12 → 13
- [ ] 5. `e2e/kit-next-frame-shortcuts.spec.ts`: every R4 check line

## Manual test scenarios

1. `#/feature/editor-chrome-toolbar`, A13: the sheet stands open, three columns; Esc closes it.
2. A01: press `?` → the sheet; the "…" menu's `Shortcuts` → the sheet; × closes, focus back on "…".
3. A10 (1024): the sheet in two columns.
