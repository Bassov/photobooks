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

- [ ] New `uikit/src/frame/types.ts` (`FrameMode`, `FrameView`, `SavingState`, `Step`, `History`, `undoStep`,
      `redoStep`); `frame/demo/state.ts` re-exports them.
- [ ] New `uikit/src/frame/TopBar/TopBarView.tsx`: the bar as drawn, every value `TopBar` takes from `barDemo.ts`,
      `useWalk`, `sampleBook` a prop (`saving`, `undo`, `redo`, `onUndo`, `onRedo`, `more`, `onMore`, `onPreview`,
      `onSize`, `pagesText`, …) plus `off?: readonly ("design" | "preview" | "finish" | "size")[]`.
- [ ] `TopBar/TopBar.tsx` becomes the wrapper that calls the demo hooks and renders `TopBarView` (no own state).
- [ ] New `TopBar/words.ts` (`pagesWord`; `demo/sampleBook.ts` re-exports it).
- [ ] `ModeSwitch.tsx` `off`; `SizeButton.tsx` `isDisabled` (the size's `off`); `ShortcutsSheet.tsx` prop `rows`
      (default: all; `MoreMenu` has its `off` rows already).
- [ ] Import path only: `EditorFrame.tsx`, `SavingWord.tsx`, `SpreadBar.tsx`, `barJoins.ts` take the types from
      `frame/types`.
- **Browser check:** none (no pixel change; the kit's top-bar e2e specs pass unedited).

## Done when

- Unit tests: `TopBarView` (`off` turns off each of design / preview / finish / size; values and callbacks come
  from props; the Shortcuts sheet's slot and focus return), `ShortcutsSheet` rows, `pagesWord`.
- `pnpm uikit:typecheck`, `pnpm typecheck`, `pnpm deps`, `pnpm knip`, `pnpm check:polka-tree` green; the kit's
  top-bar e2e specs pass unedited.
