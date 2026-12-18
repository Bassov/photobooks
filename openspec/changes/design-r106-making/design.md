## Decisions

1. The show (`makingModel.ts`) is the one source of "being made": `barMaking` (on until the book, planned in the flight) and `makingRun` (the reading row through read and sort) feed the kit's `TopBarView` (`making`, `onSkip`, no `pagesText`, `saving` null) and `Tray` (`run`).
2. `skipShow` moves from `MakingHost.tsx` to `makingModel.ts`: the bar's `Skip`, a key and a press share it.
3. The sample's photos are in the book from the start, so its making races the thumb reading against `makingStore`'s `skipped`: on `Skip` it sorts and places at once; thumbs keep landing. A folder is not raced (unread files have no asset yet).
4. Photos land on the sheet by the making's `read` (min with the gallery), and the show's `still` starts from it, not the gallery length.
5. The tray prefers a folder import's own progress, else the making's run.
6. Kit M316: `MakingDemo` provides its own `FrameToasts` queue and a `ToastRegion` at `useToastBottom(mode, view)` (tray + 26), as `FrameDemo`. No new tokens.

## Touch-set & Test Plan

- Files: `src/polka/editor/making/makingModel.ts`, `src/polka/editor/making/MakingHost.tsx`, `src/polka/editor/frame/Bar.tsx`, `src/polka/editor/tray/useTrayRun.ts`, `src/polka/sample/openSampleBook.ts`, `uikit/src/book/demo/MakingDemo.tsx`, `openspec/specs/session-state/spec.md`.
- Tests: unit beside each file; e2e `polka-sample-making.spec.ts` (Skip box + paint, Esc / press / Skip within 1 s, making state, sheet grows), `kit-next-book-making.spec.ts` (toast y 740, on top).
