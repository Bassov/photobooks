## Implementation

- [ ] 1. Door: `frame/ShortcutsSheet/*` through `kitFrame.ts` and `FRAME_MODULES`; door test count.
- [ ] 2. `src/polka/shortcuts/rows.ts` (+ key-press test over `EditorScreen`).
- [ ] 3. `src/polka/shortcuts/sheet.ts` + `ShortcutsHost.tsx` (+ tests): store, focus back, `?`, suspended keys.
- [ ] 4. `slots/Shortcuts.tsx`, `barModel.ts` and `StartFrame.tsx`: the row on, the sheet drawn.
- [ ] 5. `e2e/polka-shortcuts.spec.ts` H1–H3; update E6 / M3 pins.

## Manual test scenarios

1. Editor "…" → Shortcuts: the sheet with the kept rows; Esc closes, focus on "…".
2. `?` on the whole book opens it; × closes.
3. Start "…" → Shortcuts opens over Start; Esc closes.
