# polka-kit-bar

Tag: feature
Milestone: P5
Title: Bug: /next-roadmap-item polka-kit-bar
Status: done

## Scope

`[prep]` K1 of `rd-prod-w2` (spec §2 R1, §3 count rule, "Doors", K1 row; §12 `ShortcutsSheet` `rows`; lane
`kit-frame`, after K0 #1137). No pixel changes: the kit draws what it draws today; no kit e2e edited. Off limits:
`scripts/check-polka-tree.mjs`, `.dependency-cruiser.cjs`, `knip.json`, `uikit/src/book/**`, `uikit/src/frame/Tray/**`,
`src/polka/start/**`, `src/polka/plan/**`, `src/editor/**`, `src/core/**`.

- [x] New `uikit/src/frame/types.ts` (`FrameMode`, `FrameView`, `SavingState`, `Step`, `History`, `undoStep`,
      `redoStep`); `frame/demo/state.ts` re-exports them.
- [x] New `uikit/src/frame/TopBar/TopBarView.tsx`: the bar as drawn, every value `TopBar` takes from `barDemo.ts`,
      `useWalk`, `sampleBook` a prop (`saving`, `undo`, `redo`, `onUndo`, `onRedo`, `more`, `onMore`, `onPreview`,
      `onSize`, `pagesText`, …) plus `off?: readonly ("design" | "preview" | "finish" | "size")[]`.
- [x] `TopBar/TopBar.tsx` becomes the wrapper that calls the demo hooks and renders `TopBarView` (no own state).
- [x] New `TopBar/words.ts` (`pagesWord`; `demo/sampleBook.ts` re-exports it).
- [x] `ModeSwitch.tsx` `off`; `SizeButton.tsx` `isDisabled` (the size's `off`); `ShortcutsSheet.tsx` prop `rows`
      (default: all; `MoreMenu` has its `off` rows already).
- [x] Import path only: `EditorFrame.tsx`, `SavingWord.tsx`, `SpreadBar.tsx`, `barJoins.ts` take the types from
      `frame/types`.
- **Browser check:** none (no pixel change; the kit's top-bar e2e specs pass unedited).

## Done when

- Unit tests: `TopBarView` (`off` turns off each of design / preview / finish / size; values and callbacks come
  from props; the Shortcuts sheet's slot and focus return), `ShortcutsSheet` rows, `pagesWord`.
- `pnpm uikit:typecheck`, `pnpm typecheck`, `pnpm deps`, `pnpm knip`, `pnpm check:polka-tree` green; the kit's
  top-bar e2e specs pass unedited.

## Done

- 2026-12-14: `TopBarView` by props with `off`, `TopBar` its demo wrapper; `frame/types.ts`, `TopBar/words.ts`;
  `ModeSwitch.off`, `SizeButton.isDisabled`, `ShortcutsSheet.rows`. No door lines yet: `FRAME_MODULES` in
  `check-polka-tree.mjs` pins them (off limits here), and `TopBarView`'s closure still fails the product's
  `exactOptionalPropertyTypes` (see the PR).
