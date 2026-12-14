# polka-kit-cover-face

Tag: feature
Milestone: P5
Title: Bug: /next-roadmap-item polka-kit-cover-face
Status: done

## Scope

`[prep]` KC2 of `rd-prod-w5` (spec §2 R1, §3 KC2 row and "KC2's hinge"; lane `kit-cover`, after KC0, KC1 #1167,
K4, K5 #1173; before KC3). The cover's face, set, spine, text places and photo selection take their data by props;
the old names stay the demo's wrappers with today's signature, so every outside caller and scenario is unedited.
Off limits: `scripts/check-polka-tree.mjs`, `.dependency-cruiser.cjs`, `knip.json`, `src/polka/README.md`,
`kitBook.ts`, `kitFrame.ts`, `kitFinish.ts`, `kitSettings*`, `kitShelf.ts`, `uikit/src/book/**`,
`uikit/src/frame/**`, `uikit/src/settings/**`, `src/polka/**` else, `src/render/**`, `src/core/**`, `src/editor/**`.
KC3 (CoverBar, FontList, FontButton) and KC4 (Endpaper, BookSettings) are later items. D8, D9 apply.

- [x] New `CoverFace/CoverFaceView.tsx`: `faces`, the photo's `tone`, `safe?: { side; hinge }` (mm) by props;
      `CoverFace.tsx` the demo's wrapper.
- [x] New `CoverSet/CoverSetView.tsx`: `spineMm`, the note's words, `faces` by props (the cloth and ink colours
      are the cover's own fields); `CoverSet.tsx` the demo's wrapper.
- [x] `SpineField/Spine.tsx`, `SpineField/SpineField.tsx`, `CoverText/CoverText.tsx`: types from `cover/types`;
      what they take from `useCoverText` as the interface `CoverTextState` in `cover/types`.
- [x] New `CoverPhoto/CoverPhotoView.tsx`: the state it reads as the interface `CoverPhotoState` it declares;
      `Crop` from `SpreadPaper/Slot`; `CoverPhoto.tsx` the demo's wrapper. The K5 `picture?: ReactNode` slot.
- [x] The hinge: the safe frame's spine-side edge stands at the hinge, the other three at the safe margin; the
      kit's sample passes `safe = { side: 5, hinge: 8 }` (Generic). No hinge strip, no wrap band.
- **Browser check:** none (no product user yet); the kit's cover e2e specs pass with only the safe-frame pin
  (`kit-next-cover-screen` CV01) renewed for the 3 mm spine-side shift.

## Done when

- Component tests: each View renders from plain props (no hook); `picture` given → drawn in place of the own
  image; no `picture` → markup equals the wrapper's (today's); `safe` → spine-side edge at hinge mm, the others at
  side mm.
- `pnpm uikit:typecheck`, `pnpm typecheck`, `pnpm deps`, `pnpm knip`, `pnpm check:polka-tree` green; the kit e2e
  specs that `git grep -l` finds for the CoverFace / CoverSet / Spine / CoverText / CoverPhoto classes pass (only
  the safe-frame pin renewed); the PR body lists each Spec KC2 line and how it is met.

## Done note

2026-12-14: CoverFaceView, CoverSetView and CoverPhotoView take every value by props; CoverFace, CoverSet and CoverPhoto are the demo's wrappers with today's signatures. `CoverTextState` and `oneLine` in `cover/types`. The K5 `picture` slot sits on CoverFaceView (the cover's image is the face's; CoverPhoto draws none). The safe frame's spine-side edge stands at the hinge (Generic 8 mm, 3 mm past its 5 mm safe), ≈6.9 px at 1440 × 900; CV01's pin renewed, the other 189 kit cover tests pass unedited. No door lines: T1 holds `kitCover.ts` to `COVER_MODULES` (check-polka-tree off limits); the six lines are listed in the PR.
