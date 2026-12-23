## Decisions

1. A turn remounted the table and Inspector; Show redrew the tray and all Book settings groups; a book op redrew every panel field (profiles: PR body).
2. `turnKey` keys only what stands on the table; the kit `Table` takes `turn` and refits. Masters pass none.
3. `useSame(value, same)` keeps identity while a rebuild reads the same: tray tiles, Spread grid (`samePanel`), Master lists, own styles.
4. Kit: Size, Pages, Print are `memo` on `sameButNumbers`; their stable `onChange` writes the latest numbers.
5. Frame section: `memo` on `sameFrameSection` (frame minus content).

## Touch-set & Test Plan

| File                                                | Why           |
| --------------------------------------------------- | ------------- |
| `src/polka/editor/design/DesignHost.tsx`            | keyed spread  |
| `src/polka/editor/slots/Design.tsx`                 | `turnKey`     |
| `src/polka/editor/frame/TableArea.tsx`              | `turn`        |
| `uikit/src/frame/Table/Table.tsx`                   | `turn`        |
| `uikit/src/frame/Table/useCamera.ts`                | refit on turn |
| `src/polka/editor/design/panel/slots/Spread.tsx`    | no key        |
| `src/polka/editor/design/grid/SpreadPanel.tsx`      | reset, kept   |
| `src/polka/editor/design/grid/gridValues.ts`        | `samePanel`   |
| `src/polka/editor/masters/SectionHost.tsx`          | kept lists    |
| `src/polka/editor/design/panel/slots/Frame.tsx`     | memo          |
| `src/polka/editor/design/panel/frameValues.ts`      | comparator    |
| `src/polka/editor/design/panel/StylesHost.tsx`      | kept styles   |
| `src/polka/editor/tray/TrayHost.tsx`                | kept tiles    |
| `src/polka/editor/state/useSame.ts`                 | `useSame`     |
| `uikit/src/cover/BookSettings/BookSettingsView.tsx` | memo groups   |
| `uikit/src/cover/BookSettings/sameButNumbers.ts`    | comparator    |

- Unit: happy — a turn keeps table, bar, panel (`Design.test.tsx`), refits (`Table.test.ts`); empty — gone spread, no panel; interact — switch resets per spread, presses read the latest book (`SectionHost.test.tsx`), comparators (`gridValues`, `frameValues`, `BookSettingsView`, `useSame` tests). e2e: #1442's gates, measured only.
