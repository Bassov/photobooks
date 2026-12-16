## Implementation

- [x] 1. Door: `frame/ShortcutsSheet/*` through `kitFrame.ts` and `FRAME_MODULES`; door test count (`kitFrame.test.ts`).
- [x] 2. `src/polka/shortcuts/rows.ts` (+ key-press test over `EditorScreen`, `rows.test.tsx`).
- [x] 3. `src/polka/shortcuts/sheet.ts` + `ShortcutsHost.tsx` (+ `sheet.test.tsx`): store, focus back, `?`, suspended keys.
- [x] 4. `slots/Shortcuts.tsx`, `barModel.ts` and `StartFrame.tsx`: the row on, the sheet drawn.
- [x] 5. `e2e/polka-shortcuts.spec.ts` H1–H3; E6 / M3 pins updated.

## Manual test scenarios

1. Editor "…" → Shortcuts: the sheet with the kept rows; Esc closes, focus on "…" (e2e H2).
2. `?` on the whole book opens it; × closes (e2e H2).
3. Start "…" → Shortcuts opens over Start; Esc closes (e2e H2 Start).
