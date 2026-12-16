# polka-crop

Tag: feature
Milestone: P5
Title: Bug: /next-roadmap-item polka-crop
Status: done

## Scope

P14 of `rd-prod-w2` (spec §9 P14; addenda `rd-prod-w2-1` §9 and `rd-prod-w2-2`: no change): in the new editor's
Arrange (`src/polka/editor/spread/`) a picked photo is at once movable, zoomable (the bar and a wheel over it) and
sizable by its corners; no Crop mode, no Pan X / Pan Y (`src/editor/cropMode.ts`, `cropKeys.ts` unused). One gesture
is one undo step `Crop photo` (`setCrop` with one coalesce key from press to release). UI ref
`uikit#/feature/crop-in-frame` and `photos-in-design` "10" for the corners (rd-design-3). D8 override: no interface
size checks.

Design note: the kit's `PhotoInFrame` / `PhotoExtent` cannot be opened by `kitBook.ts`: their closure reaches
`uikit/src/sample/photos.ts` through `SpreadPaper/paperSrc` (T6 closed door), and `uikit/**` is off limits here. So
`CropHost` draws the kit's look itself (ring 2 px ink, extent line 1 px ink, 9 × 9 round corners in 15 × 15 hits,
the pale photo at 30 % past the frame) in `po-crop-*` classes with the kit's values, and the geometry is the
engine's: the extent is the box `PaperPhoto` paints (the resolved item's crop window, turns, straighten), the drag is
`cropMath.panCrop`, a corner is `cropMath.scaleCrop` held at 400 %, the wheel is the kit's `wheelZoom` (1.1 per
100 px, whole per cent, 100–400). The pale photo is `paper/PaperPhoto` (the paper's picture address) at 30 %, so the
pale photo and the frame's photo are one decoded picture on one box: no kit 0.87 px drift. The kit gap goes in the PR
body.

- [x] `src/polka/editor/spread/cropModel.ts` (+ test): the resolved item's crop → the kit's extent (frame
      fractions), the drag, the corner and the wheel over the engine's crop; limits from `cropMath.ts`.
- [x] `src/polka/editor/spread/CropHost.tsx` (+ test): the ring, the pale photo (`PaperPhoto` at 30 %), the
      extent's line and corners; press-to-release one `Crop photo` step; Esc, Replace, Caption, the bar untouched.
- [x] `src/polka/editor/spread/SpreadHost.tsx` mounts it over the paper while a photo is picked.
- **Browser check:** `e2e/polka-crop.spec.ts` at 1440 × 900 and 1024 × 768: C1 pick: ring, line, corners and the
  pale photo with the kit's values (painted: rects, `elementsFromPoint`, pixels); C2 the pale photo and the frame's
  photo are one picture, edges within 0.01 px at 100 %, 140 %, 400 %; C3 a drag is one step, Ctrl Z restores and
  keeps the photo picked; C4 a corner drag changes zoom, the bar shows it rounded; C5 a photo with no slack does not
  move; C6 `e2e/crop-in-frame.spec.ts`'s 5 behaviours without the mode (wheel zooms, drag pans, reload keeps the
  crop, Esc lets go, a 5 s pan stays responsive).

Lane boundaries: only the files above and `e2e/polka-crop.spec.ts`. Off limits: `src/polka/editor/{tray,layouts,
plan,design,missing,making,state,slots}/**`, `EditorScreen.tsx`, `frame/barModel.ts`, every `kit*.ts` door,
`check-polka-tree.mjs`, `.dependency-cruiser.cjs`, `knip.json`, `src/polka/README.md`, `src/editor/**`,
`src/core/**`, `uikit/**`, `e2e/crop-in-frame.spec.ts`.

## Done when

- `pnpm typecheck`, `pnpm deps`, `pnpm knip`, `pnpm check:polka-tree`, unit tests green, stryker ≥85 on own files.
- `e2e/polka-crop.spec.ts` covers C1–C6 at both sizes and passes; `e2e/polka-spread-arrange.spec.ts`,
  `e2e/polka-place-replace.spec.ts`, `e2e/polka-photo-bar.spec.ts` still green; `pnpm test:e2e:changed:quiet` green.
- PR body lists each Must with its test and the kit/door gap left out.
