# polka-kit-design-layers

Tag: feature
Milestone: P5
Title: Bug: /next-roadmap-item polka-kit-design-layers
Status: done

## Scope

`[prep]` KD2 of `rd-prod-w3` (spec §3 KD2 row; lane `kit-design`, KD0 → KD6; after KD1 #1198, K4, K5). No pixel
change, no kit baseline renewed, every `e2e/kit-*.spec.ts` unedited. In lane: `uikit/src/design/**`,
`src/polka/kitDesign.ts`, `src/polka/kitDesign.test.ts`. Off limits: `scripts/check-polka-tree.mjs`,
`.dependency-cruiser.cjs`, `knip.json`, `src/polka/README.md` (a needed line goes in the PR body),
`uikit/src/{masters,cover,settings,shelf,book,frame,finish}/**`, `uikit/src/ui/Picture/**`, `src/polka/**` else,
`src/core/**`, `src/editor/**`, `src/shelf/**`, `src/site/**`. D8: no interface-size checks; D9: no Cyrillic gaps.

- [x] New `uikit/src/design/DesignSurface/Layers.tsx`: everything `DesignSurface` draws that does not print (hover
      and selected outlines, handles by `handles`, group box, marquee, lock marks, the new frame, snap lines, labels,
      gap measures, guides, the turn pointers) over `paper: ReactNode`, with `frames` as boxes and angles; slots
      `under` (the grid), `masters`, `typing`, `crop`, `carried`. Nothing of the sample book or `design/demo/`
      imported by `Layers.tsx`.
- [x] `DesignSurface.tsx` becomes the wrapper: the sample spread → `Layers` with the sample's paper. It re-exports
      `DesignTable`, `pressedFrame`, `pressedHandle`, `pressedGuide` (callers, `uikit/src/masters/**` included,
      unedited).
- [x] `DesignTable` moves to its own file `DesignSurface/DesignTable.tsx`.
- [x] `CropBox.tsx`: `picture?: ReactNode` slot drawn in place of its own image (as K5 did for `PhotoInFrame`); the
      kit passes none.
- [x] `CarriedCopy.tsx`: `paper: ReactNode` in place of the sample spread's `Slot`; its call site passes the `Slot`.
- [x] Door lines in `src/polka/kitDesign.ts` for `Layers`, `DesignTable`, `CropBox`, `CarriedCopy`, with
      `kitDesign.test.ts` lines; a line that needs a `check-polka-tree.mjs` edit is held back and named in the PR
      body.
- **Browser check:** none beyond the kit design e2e specs that `git grep -l` in `e2e/` finds for `DesignSurface`,
  `pk-design`, carried and crop classes, run unedited; the built `uikit/dist` stylesheet is byte-identical.

## Done when

- `pnpm uikit:typecheck`, `pnpm typecheck`, `pnpm deps`, `pnpm knip`, `pnpm check:polka-tree` green.
- `Layers.tsx` imports nothing from `design/demo/` or the sample book (grep in the PR body); `DesignTable.tsx` is
  its own file; `CropBox` and `CarriedCopy` take their slots and the kit passes as today.
- The kit design e2e specs found by `git grep -l` in `e2e/` for `DesignSurface` / `pk-design` / carried / crop
  classes pass unedited; `pnpm uikit:build` + `pnpm uikit:typecheck` green.
- PR body lists each Spec KD2 line and how it is met.

## Done

`Layers.tsx` (no `design/demo/` or sample import), `DesignTable.tsx`, `CropBox` `picture?`, `CarriedCopy` `paper`;
`boundsOf`, `angleOf`, `LABEL_ROOM_PX` moved to `design/types.ts`. The four door lines are held back: each needs a
`DESIGN_MODULES` entry in `scripts/check-polka-tree.mjs` (off limits). The built kit stylesheet is byte-identical
(`DesignSurface.tsx` keeps the parts' sheets in their old order); 332 kit design e2e tests pass unedited.
