## Decisions

1. Doors read the kit in place; unused until P03.
2. Own optional props take `| undefined` (`FieldWords` shared); react-aria props spread only when set. DOM unchanged.
3. Pure per-file rules; kit folders, tokens read from disk.

## Touch-set & Test Plan

| Path                                        | Why              |
| ------------------------------------------- | ---------------- |
| `uikit/src/ui/Checkbox/Checkbox.tsx`        | types            |
| `uikit/src/ui/Dialog/Dialog.tsx`            | types            |
| `uikit/src/ui/Field/Field.tsx`              | types            |
| `uikit/src/ui/ListBox/ListBox.tsx`          | types            |
| `uikit/src/ui/Menu/Menu.tsx`                | types            |
| `uikit/src/ui/NumberField/NumberField.tsx`  | types            |
| `uikit/src/ui/PhotoTile/PhotoTile.tsx`      | types            |
| `uikit/src/ui/Picture/Picture.tsx`          | types            |
| `uikit/src/ui/Popover/Popover.tsx`          | types            |
| `uikit/src/ui/ProgressRow/ProgressRow.tsx`  | types            |
| `uikit/src/ui/SearchField/SearchField.tsx`  | types            |
| `uikit/src/ui/Segmented/Segmented.tsx`      | types            |
| `uikit/src/ui/Select/Select.tsx`            | types            |
| `uikit/src/ui/Tabs/Tabs.tsx`                | types            |
| `uikit/src/ui/TextField/TextField.tsx`      | types            |
| `uikit/src/ui/Toast/Toast.tsx`              | types            |
| `uikit/src/ui/ToastRegion/ToastRegion.tsx`  | types            |
| `uikit/src/ui/ToastRegion/toastQueue.ts`    | types            |
| `uikit/src/ui/ToolGroup/ToolGroup.tsx`      | types            |
| `uikit/src/ui/Toolbar/Toolbar.tsx`          | types            |
| `uikit/src/ui/Tooltip/Tooltip.tsx`          | types            |
| `uikit/src/ui/README.md`                    | bullet           |
| `src/polka/kit.ts`                          | door             |
| `src/polka/kit.css`                         | door             |
| `src/polka/README.md`                       | rules            |
| `scripts/check-polka-tree.mjs`              | T1–T5            |
| `scripts/check-polka-tree.test.mjs`         | test             |
| `scripts/assert-no-uikit-in-app-bundle.mjs` | marker           |
| `.dependency-cruiser.cjs`                   | gate: six rules  |
| `knip.json`                                 | gate: entry      |
| `quality/gates.json`                        | gate: polka-tree |
| `package.json`                              | script           |
| `.github/workflows/checks.yml`              | step name        |
| `vite.config.ts`                            | dedupe           |
| `docs/design.md`                            | section          |

Tests: sample per rule; unedited kit e2e.
