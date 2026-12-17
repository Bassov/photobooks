## Decisions

1. Copy: Alt is read once, at the press (`onGrab`'s `alt`); a later Alt changes nothing (F4). The copy's offset is
   the move's (shared helper in `useMove.ts`); the carried copy is kit `CarriedCopy` over the product's
   `PaperPhoto`; release → `duplicateFramesBy` (one step), Esc → nothing written.
2. Draw: the kit table's `onDraw` (Frame tool only) → kit `NewFrame` via `Layers.drawn`; ≥ 5 mm both ways →
   `addFrame`, picked, tool Select; smaller: nothing. No snap while drawing.
3. Keys: `Ctrl L` lock/unlock (kit `lockToggled`), Del/Backspace delete with the kit's toast and `Undo`,
   `Ctrl D X C V` via `frameClipboard.ts`, `Ctrl [ ]` / `Shift Ctrl [ ]` by `code` → `reorderFrames`.
4. Lock: a drag past 3 px, an arrow or Del with a locked frame picked says the kit's `lockedWords` once (2.5 s);
   the kit's words sit in `design/demo/` (closed to the door), so they are copied as product strings.
5. Look: only kit nodes draw (no new CSS, no tokens); `ui-review` on the copy, the new frame and the toast.

## Touch-set & Test Plan

- Files:
  - `src/polka/editor/design/move/useCopy.ts`
  - `src/polka/editor/design/draw/useDraw.ts`
  - `src/polka/editor/design/select/keys.ts`
  - `src/polka/editor/design/select/usePress.ts`
  - `src/polka/editor/design/select/SelectLayer.tsx`
  - `src/polka/editor/design/move/useMove.ts`
  - `src/polka/editor/frame/status.ts`
  - `src/polka/kitDesign.ts`
  - `scripts/check-polka-tree.mjs` (gate: the door's module list, one entry)
  - `e2e/polka-design-copy-draw.spec.ts`
- Reuse: `frameClipboard.ts`, `frameArrange.deleteFramesOp`, `toasts.say`, `flashEditorStatus`, `PaperPhoto`.
- Tests: a unit test beside each; e2e copy + Esc, draw + under 5 mm, lock sentence, delete toast + Undo, clipboard,
  order; rects vs the kit stills, paint of the copy, the new frame and the toast.
