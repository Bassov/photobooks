## Decisions

1. `clipboard.ts` is pure: module-level session clipboard, paste/duplicate geometry, sentences. `useClipboard.ts`
   binds keys, menu commands, the status sentence (timed as `useLock`'s) and the toast.
2. Copy speaks on the status line (hand-off 4.4 wins over the brief's "toast"); Del uses F6 `Toast` in a
   `ToastRegion` at tray height + `ABOVE_TRAY.spread`, as Arrange does.
3. Each command is one named `useHistory` step; the toast's `Undo` takes it back only while it is the last
   step (`takeBack`), so toast and Ctrl Z agree. Undo restores list place, stack and selection.
4. Copy ids `<id>-paste-<n>` (Alt-drag uses `-copy-`); copies keep their turn, are never locked. Cut and Del skip
   locked frames (`movable`).
5. Scenarios run a command once after mount (`DesignStart.did`) through the same code.
6. No new tokens or primitives: status `b` is `StatusLine`'s 600 `--ink`; `Toast`, `ToastRegion` as they are.

## Touch-set & Test Plan

| File                                                                 | Why        |
| -------------------------------------------------------------------- | ---------- |
| `uikit/next/src/design/demo/clipboard.ts`                            | new, pure  |
| `uikit/next/src/design/demo/useClipboard.ts`                         | new hook   |
| `uikit/next/src/design/demo/DesignDemo.tsx`                          | wiring     |
| `uikit/next/src/design/demo/useHistory.ts`                           | `takeBack` |
| `uikit/next/src/design/demo/state.ts`                                | `did`      |
| `uikit/next/src/design/scenarios/frame-context-menu/02-clipboard.ts` | FM07–FM10  |
| `e2e/kit-next-design-clipboard.spec.ts`                              | new        |

- Reuse: `ToastQueue`, `movable`, `useHistory`, `Table` status, `SPREAD_MM`.
- Tests: e2e only (no unit lane in `uikit/next`), per Done-when.
