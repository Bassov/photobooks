## Decisions

1. `slots/TrayLine.tsx` renders `photo/TrayLineHost.tsx`, which keeps `shown` in its state (the slot remounts per
   mode). Folded: the kit `TrayLine`'s markup and classes (held back from the frame door for the app's
   `exactOptionalPropertyTypes`; its CSS ships with the kit `Tray`), kit `Icon`, counts by `trayCounts` over
   `trayPhotos`, the run by `useTrayRun`. Tokens are the kit CSS's. Shown: `<TrayHost />`, unedited, with its
   height key; the tray scrolls in its own strip.
2. `photo/usePlace.ts`: calls `useLayoutsBar(spreadId)` (⇧[ ⇧]); `createDesignCarry` follows `state/carry`'s
   tray photos with the kit's `Carried` (Arrange's `lifted`), finds Design's drawn frame under the pointer and
   drops by `placeOps.drop` (P13's `CarryLayer` reads `.po-spread`, which Design's table has not);
   `placePhoto(target)` → `replaceIn` for P26/P28b. `choose` sends a `replace`, which fills an empty frame as
   `place` does. The tick's jump is `TrayHost`'s `onGo`.
3. `photo/fill.ts`: empty frames in spread order, what a fill changed, and the kit's three sentences.
   `TrayHost` takes no props, so `watchFill` reads a press on the tray's Fill button and toasts the book that
   follows (`undo: undoBook`).
4. Fill stays the book's (`fillBook`, off words `No empty frames in the book`, `Every photo is placed`).

## Touch-set & Test Plan

- Files: `src/polka/editor/design/slots/TrayLine.tsx`, `src/polka/editor/design/slots/slots.test.ts`,
  `src/polka/editor/design/photo/TrayLineHost.tsx`, `src/polka/editor/design/photo/TrayLineHost.test.tsx`,
  `src/polka/editor/design/photo/usePlace.ts`, `src/polka/editor/design/photo/usePlace.test.tsx`,
  `src/polka/editor/design/photo/fill.ts`, `src/polka/editor/design/photo/fill.test.ts`,
  `e2e/polka-design-photos.spec.ts`, `docs/roadmap/P5/polka-design-tray.md`.
- Tests: unit for fill maths and sentences, fold/unfold and counts, `placePhoto`; e2e per Must with `pixelsAt`
  paint checks and a no-page-scroll check.
