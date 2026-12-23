## Decisions

1. A turn remounted the table and the Inspector; Show redrew the tray's grid and all four Book settings groups (profiles: PR body).
2. `DesignHost` takes `turnKey`: only `DesignHostTable` is keyed (the camera fits on mount), `PanelHost` stays. The Spread slot drops its key; `SpreadPanel` resets its held-off `Same on all sides` on a new `spreadId`. Masters pass no key.
3. Tray: `useSame(trayPhotos(…), sameItems)` keeps the list's identity while every tile reads the same.
4. Kit: Size, Pages, Print are `memo` on `sameButNumbers`. Invariant: they never write `numbers`, so their stable `onChange` writes the latest numbers over theirs.

## Touch-set & Test Plan

| File                                                | Why                       |
| --------------------------------------------------- | ------------------------- |
| `src/polka/editor/design/DesignHost.tsx`            | panel outside keyed table |
| `src/polka/editor/slots/Design.tsx`                 | `turnKey`                 |
| `src/polka/editor/design/panel/slots/Spread.tsx`    | no key                    |
| `src/polka/editor/design/grid/SpreadPanel.tsx`      | reset per spread          |
| `src/polka/editor/tray/TrayHost.tsx`                | kept tiles                |
| `src/polka/editor/tray/useSame.ts`                  | `useSame`, `sameItems`    |
| `uikit/src/cover/BookSettings/BookSettingsView.tsx` | memo groups               |
| `uikit/src/cover/BookSettings/sameButNumbers.ts`    | comparator                |

- Reuse: kit demo `useSame` pattern.
- Unit: happy — a turn keeps the panel, new table (`Design.test.tsx`); empty — a gone spread draws no panel (`SpreadPanel.test.tsx`); interact — turn away and back resets the switch; Show then Endpapers keeps numbers (`BookSettingsView.test.ts`); `useSame.test.ts`. e2e: #1442's gates, measured only.
