## Implementation

- [x] 1. `MoreMenu` (F8 Menu under the "…" button: 188 wide, 8 px, right edges in line; Shortcuts `?`, Settings; under 900 Preview + rule first) in `TopBar` — fc048463, e2e A12 / A01
- [x] 2. Narrow rules: container queries on `editor` (size alone, no `Saved` under 1100; back arrow alone, no Preview in the bar under 900) + `useFrameNarrow` for the menu row and tooltips — fc048463, e2e A10 / A11
- [x] 3. Scenarios A10 Window 1024, A11 Window 880, A12 More menu — fc048463, shell spec registry pins
- [x] 4. `e2e/kit-next-frame-menu-narrow.spec.ts`; count pins in `e2e/kit-next-frame-shell.spec.ts` — 6 passed; all `e2e/kit-next-*` 220 passed

## Manual test scenarios

1. `#/feature/editor-chrome-toolbar`, A12: the menu stands under "…", right edges in line; Esc closes it.
2. A11: Preview is not in the bar; "…" shows Preview, a rule, Shortcuts, Settings.
3. A10: Undo → `Unsaved changes`; the title is cut, nothing overlaps.

- OK (kit-only: agent manual-qa cannot drive the kit) 1–3 walked by `e2e/kit-next-frame-menu-narrow.spec.ts` (real pointer, keys, paint probes) and a clipped A11 screenshot with the menu open; `pnpm uikit:qa:quick` 63 passed.
