## Implementation

- [x] 1. `shortcuts.ts`: the 28 rows in `02d`'s order and groups, `capsFor` (macOS glyphs, ⌥ ⇧ ⌘), `isMac` (`platform=mac`) — 765cf1bb; e2e `platform=mac` test
- [x] 2. `ShortcutsSheet` + CSS: scrim in the frame, sheet box, three columns, two under 1100, scrolling middle part, ×, Esc, scrim click, focus — 765cf1bb; e2e A13, 1024, A10, 1024 × 500 tests
- [x] 3. Top bar: open state, the menu's `Shortcuts` row, `?` (not in a field), focus back to the opener; `BarStart.shortcutsOpen` — 765cf1bb; e2e A01 and A08 tests
- [x] 4. Scenario A13 `13-shortcuts.tsx`; shell spec's scenario pins 12 → 13 — 765cf1bb; `e2e/kit-next-frame-shell.spec.ts` green
- [x] 5. `e2e/kit-next-frame-shortcuts.spec.ts`: every R4 check line — 8 passed locally

## Manual test scenarios

1. `#/feature/editor-chrome-toolbar`, A13: the sheet stands open, three columns; Esc closes it.
2. A01: press `?` → the sheet; the "…" menu's `Shortcuts` → the sheet; × closes, focus back on "…".
3. A10 (1024): the sheet in two columns.

Evidence: agent manual-qa cannot drive kit pages (it waits for the prod editor shell), so the three scenarios are walked by `e2e/kit-next-frame-shortcuts.spec.ts` with a real keyboard and pointer (OK: A13 box and paint; OK: `?`, menu row, Esc, ×, scrim, focus return; OK: A10 and 1024 two columns; OK: 1024 × 500 scrolls inside) and `pnpm uikit:qa:quick` (63 passed).
