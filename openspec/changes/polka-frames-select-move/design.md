## Decisions

1. **Wiring.** P22a gives `Layers` only `selected` and `snap`, and `DesignTable` no `onPress` / `onGrab`; a second
   `Layers` from the slot would duplicate `.pk-design-paper` and the frame boxes. So `DesignHost` changes by a few
   lines: `<SelectLayer>` (adds `selected`, `hover`, `onHover`, `locked`, `marquee`) wraps `Layers`, `usePress` feeds
   `DesignTable`. `slots/Select.tsx` holds the keys (Esc, arrows), draws nothing.
2. **Selection (R4).** `frameSelection` holds the picked frames; the view's `pickedFrame` mirrors a selection of one,
   so `panelOf` and Arrange keep working. A press on a picked frame of several keeps the set; let go undragged, it
   collapses.
3. **Marquee.** `marquee.ts`'s session is the old pasteboard's; its hit test (`buildFrameHitIndex`, `hitFrames`) is
   used; Shift keeps the earlier set; Esc restores it.
4. **Move (R5).** Past 3 px each pointer move dispatches `moveFrames` (unlocked frames) with one key and the kit's
   `Move frame(s)`; Esc held → `discardStep`. Arrows 1 / 10 mm, a step each. No clamp (bleed).
5. **Snap.** `buildSnapIndex` + `buildGridAnchors` (grid shown), `snapRect` with `altKey: false`; Snap off → none.
   Lines → `Caught` with the Spec's words; equal gaps across → `EqualGaps`.
6. **Look.** Tokens and chrome are the kit parts'; no new CSS; skill `ui-review` before push.

## Touch-set & Test Plan

- `src/polka/editor/design/DesignHost.tsx`
- `src/polka/editor/design/slots/Select.tsx`, `src/polka/editor/design/slots/slots.test.ts`
- `src/polka/editor/design/select/usePress.ts`, `src/polka/editor/design/select/usePress.test.ts`
- `src/polka/editor/design/select/SelectLayer.tsx`, `src/polka/editor/design/select/SelectLayer.test.tsx`
- `src/polka/editor/design/move/useMove.ts`, `src/polka/editor/design/move/useMove.test.ts`
- `src/polka/editor/design/move/snap.ts`, `src/polka/editor/design/move/snap.test.ts`
- `e2e/polka-design-select.spec.ts`; `docs/roadmap/P5/polka-frames-select-move.md`
- Tests: unit per module; e2e F1–F4, F10–F12, R5 timing.
