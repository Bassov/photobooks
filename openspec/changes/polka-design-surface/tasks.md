## Implementation

- [x] 1. Kit unblock: `design/types.ts` shared types, demo re-exports, `DesignTable`/`Layers` strict props; door lines.
- [x] 2. `state/mode.ts` (+ test); `Bar.tsx` mode + `onMode`; `BAR_OFF` without `design` (+ test line).
- [x] 3. `design/state/{held,typing,crop}.ts` (+ tests); `design/slots/*` stand-ins.
- [x] 4. `design/designView.ts` (+ test) and `design/DesignBar.tsx`.
- [x] 5. `design/DesignHost.tsx`, `slots/Design.tsx` (+ tests); `EditorScreen.tsx` renders it on a spread in Design.
- [x] 6. `e2e/polka-design-surface.spec.ts`: Musts (1)–(3) at 1440 × 900 and 1024 × 768.

## Manual test scenarios

1. `?ui=polka&testLibrary`, open a spread, pick a photo, click `Design`: the same spread, the frame picked; F, T, V
   pick the tool; Rulers toggles; Ctrl + zooms; `Arrange`: the spread, the photo still picked.
2. On the whole book click `Design`: still the whole book.

`pnpm agent manual-qa`: both lines "expected editor-shell visible / observed missing". The harness waits for the
old shell, which `?ui=polka` does not mount. Evidence: `e2e/polka-design-surface.spec.ts` (1)–(3) at 1440 × 900 and
1024 × 768, which walk both scenarios (6/6 OK). `ui-review`: pass (kit parts only, labelled radios/toggles, keys;
paint, whole book and no page scroll checked by the e2e).
