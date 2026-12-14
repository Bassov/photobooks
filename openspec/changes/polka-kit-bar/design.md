## Decisions

1. `TopBarView` keeps only what drawing needs: the frame's width (`useFrameNarrow`), the sheet's holder
   (`.pk-frame`) and the focus return when the Shortcuts sheet closes. Book state, history, saving, walk and joins
   stay in the wrapper `TopBar`.
2. The Shortcuts sheet is a slot: `shortcuts: { opener, sheet(holder) } | null`. `TopBarView` imports no
   `ShortcutsSheet` (its `react-aria` import fails the product's knip; the product mounts its own sheet, spec §4).
3. `onMore(action, from)` passes the "…" button, so the wrapper keeps today's opener for the sheet.
4. `off`: `design` → `ModeSwitch.off`; `preview` → the Preview button and the menu's Preview row off; `finish` →
   `FinishButton` state `off`; `size` → `SizeButton.isDisabled` (no new CSS: the kit draws no off size today).
5. `ShortcutsSheet.rows` keeps rows by `what`; an emptied group or column leaves (`columnsWith`).
6. Props of the new and changed parts are typed `| undefined` and spread conditionally, so a later door line passes
   the product's `exactOptionalPropertyTypes`.

## Touch-set & Test Plan

| File                                                | Why                     |
| --------------------------------------------------- | ----------------------- |
| `uikit/src/frame/types.ts`                          | new: closed frame types |
| `uikit/src/frame/TopBar/TopBarView.tsx`             | new: the bar by props   |
| `uikit/src/frame/TopBar/TopBar.tsx`                 | wrapper                 |
| `uikit/src/frame/TopBar/words.ts`                   | new: `pagesWord`        |
| `uikit/src/frame/ModeSwitch/ModeSwitch.tsx`         | `off`                   |
| `uikit/src/frame/SizeButton/SizeButton.tsx`         | `isDisabled`            |
| `uikit/src/frame/ShortcutsSheet/ShortcutsSheet.tsx` | `rows`                  |
| `uikit/src/frame/demo/state.ts`                     | re-exports `types`      |
| `uikit/src/frame/demo/sampleBook.ts`                | re-exports `pagesWord`  |
| `uikit/src/frame/EditorFrame/EditorFrame.tsx`       | import path             |
| `uikit/src/frame/SavingWord/SavingWord.tsx`         | import path             |
| `uikit/src/frame/SpreadBar/SpreadBar.tsx`           | import path             |
| `uikit/src/frame/TopBar/barJoins.ts`                | import path             |
| `uikit/src/frame/TopBar/TopBarView.test.ts`         | unit tests              |
| `docs/roadmap/P5/polka-kit-bar.md`                  | item scope              |

- Reuse: the kit's parts unchanged in look; `MoreMenu.off` as it is.
- Tests: unit `TopBarView.test.ts` (values, callbacks, each `off`, sheet slot and focus, `columnsWith`, `pagesWord`);
  e2e: the kit's top-bar specs unedited (`kit-next-frame-topbar`, `-shell`, `-menu-narrow`, `-preview`).
