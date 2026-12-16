## Decisions

1. `shortcuts/rows.ts` maps every kit row to where the product answers it, or `null`; the kept ones are the sheet's
   `rows` (the kit drops empty groups). Out: Shuffle (no-op today), Inspector, Design's frame keys.
2. `shortcuts/sheet.ts` store: open with an opener, close gives it the focus back; editor keys suspended while open.
3. `?` (no Ctrl/⌘/Alt, not typing) opens it in the editor only; Start opens it from "…" (kit `DemoStartBar`).
4. `shortcuts/ShortcutsHost.tsx` portals the kit sheet into `.pk-frame` / `.pk-start`; no new tokens or primitives.
5. Door gains `frame/ShortcutsSheet/*`: its `react-aria` already reaches the product via `ui/ToastRegion`.

## Touch-set & Test Plan

| File                                      | Why                       |
| ----------------------------------------- | ------------------------- |
| `src/polka/editor/slots/Shortcuts.tsx`    | the editor's sheet + `?`  |
| `src/polka/shortcuts/rows.ts`             | kept rows                 |
| `src/polka/shortcuts/sheet.ts`            | open / close store        |
| `src/polka/shortcuts/ShortcutsHost.tsx`   | the kit sheet in a holder |
| `src/polka/editor/frame/barModel.ts`      | the row on                |
| `src/polka/start/StartFrame.tsx`          | the row on in Start       |
| `src/polka/kitFrame.ts`                   | door lines                |
| `scripts/check-polka-tree.mjs`            | `FRAME_MODULES` lines     |
| `src/polka/kitFrame.test.ts`              | door count                |
| `src/polka/shortcuts/rows.test.tsx`       | every shown key acts      |
| `src/polka/shortcuts/sheet.test.tsx`      | store, focus, `?`         |
| `src/polka/editor/frame/barModel.test.ts` | row on                    |
| `src/polka/editor/frame/Bar.test.tsx`     | row on                    |
| `src/polka/start/StartFrame.test.tsx`     | row on                    |
| `e2e/polka-shortcuts.spec.ts`             | H1–H3                     |
| `e2e/polka-editor-frame.spec.ts`          | E6 pin                    |
| `e2e/polka-settings-rows.spec.ts`         | M3 pin                    |

- Unit: `rows.test.tsx` renders `EditorScreen` and presses each kept key. e2e: H1–H3 with a paint probe.
- `ui-review` before push.
