## Decisions

1. Rows: `shortcuts/rows.ts` maps every kit row (`SHORTCUT_COLUMNS[].rows[].what`, 35) to where the product answers
   it, or `null`. Kept (22): Anywhere 5, View 4 (kit `Table` camera on a spread), Whole book 5 without Shuffle
   (`spreadActions.onShuffle` is a no-op), Photos 2 (kit `Tray` selection), Design 6 (V F T, grid chords, ⇧[ ⇧]).
   Out (13): Shuffle, Inspector, frame move 1/10 mm, cut/copy/paste, duplicate, forward/backward, front/back, lock,
   delete frame, crop/type Enter, let go of the frame, the frame's menu. `SHORTCUT_ROWS` = kept `what`s, passed as
   the sheet's `rows` (the kit drops empty groups and columns).
2. State: `shortcuts/sheet.ts`, a tiny store (`openShortcuts(opener)`, `closeShortcuts()`); close gives the focus
   back to the opener (the "…" button from a menu row, the focused element for `?`). While open, editor keys are
   suspended (`suspendEditorKeys`, read-only API), as the kit's bar ignores Ctrl Z under the sheet.
3. `?`: a window keydown (no Ctrl/⌘/Alt, not typing, not suspended) installed by the editor slot only; Start opens
   it from "…" alone (kit `DemoStartBar`).
4. Host: `shortcuts/ShortcutsHost.tsx` portals the kit sheet into `closest('.pk-frame' | '.pk-start')`; the editor
   slot and Start each render one.
5. Door: `FRAME_MODULES` + `kitFrame.ts` gain `frame/ShortcutsSheet/shortcuts`, `…/ShortcutsSheet`; the held-back
   reason (`react-aria`) is stale: `ui/ToastRegion` already brings it through `kit.ts` and vite aliases it.

## Touch-set & Test Plan

| File                                    | Why                       |
| --------------------------------------- | ------------------------- |
| `src/polka/editor/slots/Shortcuts.tsx`  | the editor's sheet + `?`  |
| `src/polka/shortcuts/rows.ts`           | kept rows                 |
| `src/polka/shortcuts/sheet.ts`          | open / close store        |
| `src/polka/shortcuts/ShortcutsHost.tsx` | the kit sheet in a holder |
| `src/polka/editor/frame/barModel.ts`    | the row on                |
| `src/polka/start/StartFrame.tsx`        | the row on in Start       |
| `src/polka/kitFrame.ts`                 | door lines                |
| `scripts/check-polka-tree.mjs`          | `FRAME_MODULES` lines     |
| `e2e/polka-shortcuts.spec.ts`           | H1–H3                     |

- Tests updated: `kitFrame.test.ts` (count 22), `barModel.test.ts`, `Bar.test.tsx`, `StartFrame.test.tsx`,
  `e2e/polka-editor-frame.spec.ts` E6, `e2e/polka-settings-rows.spec.ts` M3 (the row is on now).
- Unit: `rows.test.tsx` renders `EditorScreen` and presses every kept row's key (or Ctrl wheel / Ctrl click) and
  expects an effect; every kit row has an entry. `sheet.test.ts`: open/close/focus/suspend/`?` gates.
- e2e H1 rect/type/groups vs kit `#/feature/…` 4.6 page with the same rows, paint probe; H2 Esc/× focus on "…"
  (editor + Start); H3 `?platform=mac` caps.
