# polka-kit-design-product-rules

Tag: lite
Milestone: P5
Title: Bug: /next-roadmap-item polka-kit-design-product-rules
Status: done

## Scope

KD6 of `rd-prod-w3` (spec §3 KD6 row, §1 Snap / Sizes / Frame styles / Menu rows, §13 "Style ranges" decision;
plan `rd-prod-plan` §7 decisions 6 and 8; lane `kit-design`, after KD0–KD4). The product's tested numbers go into
the kit: the kit changes behaviour on purpose. In lane: `uikit/src/design/demo/drag.ts`,
`uikit/src/design/demo/snap.ts`, `uikit/src/design/Inspector/limits.ts`, `uikit/src/design/FrameMenu/rows.ts`,
their unit tests, and the `e2e/kit-*` specs whose pins these numbers move. Off limits: `uikit/src/design/Inspector/**`
but `limits.ts`, `uikit/src/design/demo/spreadPanel.ts`, `src/polka/kitDesign.ts`/`.test.ts` (KD5), `src/**` (read
only), `scripts/check-polka-tree.mjs`, `.dependency-cruiser.cjs`, `knip.json`,
`uikit/src/{masters,shelf,book,settings,ui,finish}/**`. D8: no interface-size checks; D9: no Cyrillic gaps.

- [x] `demo/drag.ts`: `keepOnSpread` lets a frame reach the bleed and past it, keeping `KEEP_MM` 5 mm on the
      spread (plan §7 decision 6); the numbers match the product's rule in `src/editor/`.
- [x] `demo/snap.ts`: `SNAP_PX` 8; columns and rows catch at 16 px and only while the grid shows (plan §7
      decision 8; product `FRAME_SNAP_PULL_PX`, `GRID_SNAP_PULL_PX`).
- [x] `Inspector/limits.ts`: `STYLE_RANGES` mat 0–10, line 0–2, corners 0–12 mm (product `FrameLookSections.tsx`).
- [x] `FrameMenu/rows.ts`: on a `fitted` photo the fit row reads `Fill frame` (product `frameMenuModel.ts`).
- [x] Unit tests for each: a frame dragged past the bleed stops with 5 mm on the spread; snap catches at 8 px and
      not at 9; grid snap off when the grid is hidden; range clamps; the `fitted` row label.
- **Browser check:** the `e2e/kit-*` specs whose pins these numbers move (found by `git grep -n` for the symbols,
  the old range maxima and the menu words), updated and run; each named in the PR body with its reason; no other
  baseline renewed.

## Done when

- `pnpm uikit:typecheck`, `pnpm typecheck`, `pnpm deps`, `pnpm knip`, `pnpm check:polka-tree` green.
- The four rules hold with the product's numbers (unit tests above; numbers quoted against the product source in
  the PR body).
- The moved kit e2e pins updated and passing, each named with its reason.
- `pnpm uikit:build` (and the kit QA script if present) green.
- The PR body lists each Spec KD6 line and how it is met.
