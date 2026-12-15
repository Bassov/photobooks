# polka-photo-bar

Tag: feature
Milestone: P5
Title: Bug: /next-roadmap-item polka-photo-bar
Status: done

## Scope

P12b of `rd-prod-w2` (spec §9 P12, Musts A3–A5; split from P12 #1220): the kit `PhotoBar` on a picked photo of the
spread in Arrange. UI ref `uikit#/feature/photo-bar`. D8 override: no interface size checks.

- [x] `src/polka/editor/spread/PhotoBarHost.tsx`: kit `PhotoBar` over the table, placed by the kit's
      `placePhotoBar` (photo's level box, the table, the bar under the spread to avoid); Zoom → the frame's crop
      zoom; `Rotate` → the quarter turn of `photoRotate.ts`; `Caption` → the existing `CaptionHost`; `Replace` →
      `state/replace` (a chosen photo → op `replace`); `Remove` → `unplace`. Wired in `SpreadHost.tsx`.
- [x] `photoActions.ts` lines (+ tests): Rotate and Remove each one undo step with its name.
- **Browser check:** `e2e/polka-photo-bar.spec.ts` at 1440 × 900 and 1024 × 768: A3 the six `photo-bar` scenarios
  (at rest, zoom, caption on, replace on, narrow photo, upper edge), the bar placed by `placePhotoBar`; A4 Rotate
  and Remove each undo in one step with its name (Caption stays green in `polka-spread-arrange`); A5 Replace on:
  a chosen photo swaps the frame's photo. Visible Musts are checked by paint (rects / `elementsFromPoint`).

Lane boundaries: only `src/polka/editor/spread/**`, `src/polka/editor/state/replace.ts` (+ test),
`e2e/polka-photo-bar.spec.ts`. No `uikit/**`, `src/core/**`, `src/editor/**`, `frame/**`, `slots/**`,
`EditorScreen.tsx`, `scripts/check-polka-tree.mjs`, `knip.json`; a kit gap or a missing core op goes in the PR body.

## Done when

- `pnpm typecheck`, `pnpm deps`, `pnpm knip`, `pnpm check:polka-tree`, unit tests green, stryker ≥85 on own files.
- `e2e/polka-photo-bar.spec.ts` covers A3–A5 at both sizes and passes; `e2e/polka-spread-arrange.spec.ts` still
  green; `pnpm test:e2e:changed:quiet` green.
- PR body lists each Must A3, A4 (Rotate, Remove), A5 with its test.

## Done

Shipped A3 (six scenarios, bar placed by `placePhotoBar`), A4 Rotate / Remove (`Rotate photo`, `Remove photo`), A5
Replace by the `choose` seam. Not shipped: tray tiles without a cross while Replace is on (the tray is P10's), the
missing-file bar (P18).
