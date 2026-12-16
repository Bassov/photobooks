# polka-designed-spread

Tag: feature
Milestone: P5
Title: Bug: /next-roadmap-item polka-designed-spread
Status: done

## Scope

P21 of `rd-prod-w2` (spec §9 P21, §10's layout-change rule; addenda `rd-prod-w2-1`, `rd-prod-w2-2`: no change): a
spread Design made, in the new editor's Arrange (`src/polka/editor/spread/`). UI ref `uikit#/feature/designed-spread`
"01". The drawing is R2's (the engine's `SpreadView`, already on main): not repainted. D8 override: no interface size;
D9: book faces stay Inter, Lora.

- [x] `src/polka/editor/spread/quiet.ts` (+ test): what Arrange leaves alone. Text frames and a master's items take no
      pick (the rule `arrange.ts` keeps, moved here); a text frame whose text is left out (painted taller than its
      whole-line box) gets the kit's quiet `+` through `OnTable`'s `frames` (the kit's `QuietOver`).
- [x] `arrange.ts` / `usePick.ts`: a turned frame picks inside its turned box, not its level bounding box.
- [x] `CropHost.tsx` (+ test): the pale photo's hole turns with the frame (the ring, line, corners, drag and the bar
      already follow the kit's `angle` rules: `rotate`, `alongFrame`, `levelBox`).
- [x] `src/testFixtures/loadPainterFixture.ts` `&designed=1`: pages 2–3 with a frame at 4°, White mat, Hairline, a
      Title and a Body text that runs past its box.
- **Browser check:** `e2e/polka-designed-spread.spec.ts` on `?ui=polka&fixture=painter&designed=1`: G1 the frames'
  boxes, the 4° turn, the mat and line widths in mm × zoom in the whole book's cell and on the table, painted
  (pixels); the quiet `+` at the Body; G2 the turned photo picks by its turned box, crops (a drag along its axes, one
  step), replaces (the turn kept); its caption field stays level under its unturned box; G3 a layout change resets the
  turn, keeps the styles, keeps the text frames as they are, on top.

Lane boundaries: only the files above, `SpreadHost.tsx` and the e2e spec. Off limits: `uikit/**`, `src/polka/kit*.ts`,
`scripts/check-polka-tree.mjs`, `src/core/**`, `src/editor/**`, `src/render/**`, `state/{view,toasts,carry}.ts`,
`vite.config.ts`, `slots/*.tsx`, `EditorScreen.tsx`, `masters/**`, `plan/**`, `layouts/**`, `finish/**`, `cover/**`.

## Done when

- `pnpm typecheck`, `pnpm deps`, `pnpm knip`, `pnpm check:polka-tree`, changed unit tests green, stryker ≥85 on own
  files.
- `e2e/polka-designed-spread.spec.ts` covers G1–G3 and passes; `pnpm test:e2e:changed:quiet` green.
- PR body lists each Must with its test, and what the kit/door leaves out.
