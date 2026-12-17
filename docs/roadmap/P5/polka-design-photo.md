# polka-design-photo

Tag: feature
Milestone: P5
Title: Bug: /next-roadmap-item polka-design-photo
Status: done

## Scope

P28b of Designer Spec `rd-prod-w3` §11 (Musts P4–P7), lane `design-photo`, after P22b, KD4, P14 and P23a. UI ref:
kit `inspector` "A small file", "A missing file", "Adjust opened"; `photos-in-design` "The photo moved in its frame",
"The photo sized by a corner", "A fitted photo in crop", "A turned frame in crop". D8: no interface size, no
125/150 % checks. D9: never raise missing Cyrillic.

- [x] `design/panel/slots/Photo.tsx` → `design/photo/PhotoPanel.tsx` (+ test): kit `PhotoSection` fed by the
      picked frame: file name and pixels, ppi; Fill / Fit → `setFit`; Zoom 100–400 → `setCrop`; Straighten ±45 by
      0.5, Rotate and Flip through `photoRotate.ts`; Adjust −100…100 → `setFrameAdjust`; `Reset crop` →
      `resetCrop`; "A small file" by `isAssetLowRes`; "A missing file" → P18's review. Every change one named undo
      step (a slider from press to release).
- [x] `design/slots/Crop.tsx` → `design/photo/CropInDesign.tsx` (+ test): Enter or a double click on a photo frame
      opens wave 2's `CropHost` (imported, unedited) in `Layers`' `crop` slot; Enter, Esc or a press outside ends
      it; the wheel over the pale part stays the camera's.
- [x] `src/polka/kitDesign.ts` (+ test, `DESIGN_MODULES`): `Inspector/Inspector`, `Inspector/limits` (the section's
      rows and limits; `PhotoSection` itself reaches the kit's sample through `PhotoInFrame`'s `paperSrc`, so the
      product draws its markup from kit primitives), and the door lines for the next items of the wave:
      `GuideLine`, `Rulers` (P24b), `Inspector/TextSection` (P27d), `Inspector/styles` (P25c).
- [x] `e2e/polka-design-photo-panel.spec.ts`: P4 (crop in Design: ring, line, one picture), P5 (one named step
      each, one Ctrl Z), P6 (the section's states against the kit), P7 (`photo-rotate` behaviours).
- **Browser check:** `?ui=polka&fixture=painter`, open a spread, `Design`, pick a photo: the Photo section shows the
  file; Zoom moves the photo and Ctrl Z takes it back in one step; Enter → the crop ring and the pale photo; a
  drag moves the photo; Esc ends crop.

## Done when

`pnpm typecheck`, `pnpm deps`, `pnpm knip`, `pnpm check:polka-tree`, lint (complexity ≤ 15 for new functions),
unit tests green, stryker ≥ 85 on own files; `e2e/polka-design-photo-panel.spec.ts` covers P4–P7 and passes;
`e2e/polka-design-select.spec.ts`, `polka-design-copy-draw.spec.ts`, `polka-design-inspector.spec.ts`,
`polka-crop.spec.ts` still green; `pnpm test:e2e:changed:quiet` green; the PR body lists each Must with its test
and the door lines added for P24b, P27d, P25c.

## Hard nos

No edit to `design/cover/**`, `design/{DesignBar,DesignHost,PanelHost}.tsx`, `src/polka/editor/slots/Design.tsx`,
`spread/{usePick.ts,CropHost.tsx,cropModel.ts}`, `design/panel/slots/{Frame,Caption,Several,Text,Spread}.tsx`,
`design/panel/FramePanel.tsx`, `design/{guides,text,menu}/**`, `src/site/**`, `src/editor/**`, `src/core/**`,
`uikit/**`, `e2e/kit-*`, `e2e/design-r*`, `playwright.config.ts`.
