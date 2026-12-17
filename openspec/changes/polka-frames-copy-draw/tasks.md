## Implementation

- [x] 1. `useMove.ts`: shared drag offset (`dragOf`, `offsetOf`), the lock sentence past 3 px; tests.
- [x] 2. `move/useCopy.ts`: Alt-press carry store, `duplicateFramesBy` on release, Esc drops; `usePress` routes
      `alt`; tests.
- [x] 3. `draw/useDraw.ts`: Frame tool drag → `addFrame` (≥ 5 mm), `drawn` store, status words, tool → Select;
      `usePress.onDraw`; tests.
- [x] 4. `select/keys.ts`: lock, delete + toast, clipboard, order keys; registered by `SelectLayer`; tests.
- [x] 5. `SelectLayer.tsx`: `carried` (kit `CarriedCopy` + `PaperPhoto`), `drawn`; door line `CarriedCopy` in
      `kitDesign.ts` with its `DESIGN_MODULES` entry in `scripts/check-polka-tree.mjs`; `frame/status.ts` lets the
      new sentences on the line; tests.
- [x] 6. `e2e/polka-design-copy-draw.spec.ts`.

## Manual test scenarios

1. `?ui=polka&testLibrary`, a spread, Design: Alt-drag a frame → the original stays, a copy lands; Ctrl Z: one
   step back. Alt-drag then Esc: nothing.
   OK (e2e `F7 "A copy carried with Alt"`, Chromium, real pointer + Alt).
2. `F`, drag on the page → a new frame, tool Select; a 2 mm drag → nothing.
   OK (e2e `F8 "Drawing a frame"`).
3. Ctrl L, drag the frame → it stays, the status says the lock sentence; Del → refused; Ctrl L, Del → toast, Undo.
   OK (e2e `F9 "Locked"` and `the kit's toasts`).
