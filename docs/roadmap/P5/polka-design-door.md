# polka-design-door

Tag: feature
Milestone: P5
Title: Bug: /next-roadmap-item polka-design-door
Status: done

## Scope

`[prep]` KD0 of `rd-prod-w3` (spec §3 door paragraph, T6 allow list and KD0 row; lane `kit-design`, KD0 → KD6). No
pixel changes, no `uikit/**` edit, no kit e2e edited. Off limits: `uikit/src/**`, `src/shelf/**`, `src/render/**`,
`src/polka/screens/**`, `src/polka/editor/**`, `src/editor/**`, `src/core/**`.

- [x] `src/polka/kitDesign.ts`: the Design door, one `export * from` line per closed module of `uikit/src/design/`
      (`SaveStyleDialog`, `SnapLabel`, `SnapLine`), in that order; `kitDesign.test.ts`: each line resolves and the door
      re-exports exactly those modules.
- [x] `scripts/check-polka-tree.mjs`: `KIT_DESIGN_TS` + `DESIGN_MODULES` (T1 module door, in order); T6 closed door:
      closure in `uikit/src/` `ui/`, `core/`, `design/`, `book/types.*`, `book/place.*`, `book/PhotoInFrame/`,
      `book/PhotoExtent/`, `book/SpreadPaper/Slot.*`, `book/SpreadPaper/PaperBox.*`, `frame/Table/`; never `demo/`,
      `scenarios/`.
- [x] `.dependency-cruiser.cjs`: `kit-through-the-door` lets `kitDesign.ts` through; one `door-takes-components` rule
      (`kitDesign.ts` → `^uikit/src/design/` only). `knip.json`: the door as an entry. `src/polka/README.md`: one line.
- [x] Door lines of #1176 (KS1), #1181 (K6), #1182 (KC2), all merged during this item: K6's five `kitBook.ts`
      lines (`LayoutsSheet`, `sheet`, `words`, `Making`, `timing`); KC2's `kitCover.ts` lines `Spine`, `SpineField`,
      `CoverText` (held back: `CoverFaceView`, `CoverSetView` for the app's strict tsc, `CoverPhotoView` for T6 via
      `book/SpreadPaper/paperSrc`); KS1 none (its body leaves them to KS2).
- **Browser check:** none (no UI; nothing imports the door yet).

## Done when

- `check-polka-tree.test.mjs`: a `kitDesign.ts` line reaching `design/demo/` or `scenarios/` is refused (T6); the
  allow list passes `ui/`, `core/`, `design/` and the named `book/`, `frame/` parts and refuses the rest.
- `pnpm uikit:typecheck`, `pnpm typecheck`, `pnpm deps`, `pnpm knip`, `pnpm check:polka-tree` green; kit e2e
  unedited; no pixel change.

## Done

- 2026-12-15: the Design door with 3 lines (`SaveStyleDialog`, `SnapLabel`, `SnapLine`; closure in `ui/`, `design/`);
  check-polka-tree `DESIGN_MODULES` (T1) and the Spec's full T6 allow list; depcruise door rule; knip entry; README
  line. #1181, #1182 merged mid-item: 5 book lines, 3 of KC2's 6 cover lines (3 held back: strict tsc, T6).
