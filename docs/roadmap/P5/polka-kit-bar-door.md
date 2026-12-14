# polka-kit-bar-door

Tag: lite
Milestone: P5
Title: Bug: /next-roadmap-item polka-kit-bar-door
Status: done

K1b (Designer Spec rd-prod-w2 §3, lane `kit-frame`, kind `[prep]`): K1 (#1150) split the kit's top bar into
`TopBarView` but added no door lines, so `src/polka/editor/**` cannot mount the kit's bar or `EditorFrame`.
Re-exporting them fails `pnpm typecheck` with 13 errors inside `uikit/src/frame/**` (11 × TS2375
`exactOptionalPropertyTypes`, 2 × possibly undefined in `TopBar/useFrameNarrow.ts`).

## Scope

- [ ] `src/polka/kitFrame.ts`: door lines for `TopBarView` (with its prop types), `EditorFrame` and the closed parts they need that `FRAME_MODULES` held back.
- [ ] `uikit/src/frame/**` prop types: optional props take `| undefined` (or the call narrows); the two `useFrameNarrow.ts` errors fixed. Types only, no behaviour change.
- [ ] `scripts/check-polka-tree.mjs` `FRAME_MODULES` lists the new door lines in order.
- [ ] Unit test: `kitFrame.ts` exports `TopBarView` and `EditorFrame`.
- **Browser check:** none (types and re-exports only; 0 pixel changes). The kit's top-bar e2e specs pass unedited.

## Done when

`pnpm uikit:typecheck`, `pnpm typecheck`, `pnpm deps`, `pnpm knip`, `pnpm check:polka-tree` green with `TopBarView`
and `EditorFrame` importable from `src/polka/kitFrame.ts`; the kit's top-bar e2e specs pass unedited; 0 pixel changes.
