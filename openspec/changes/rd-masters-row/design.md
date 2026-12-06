## Decisions

1. Mount: `Flatplan` gains `above?: ReactNode`, drawn in `.pk-fp-wrap` before the grid in Design only (it scrolls with the grid; Arrange unchanged); `BookStart.above` passes it through `BookDemo`.
2. `MastersRow` keeps the demo's row state: the list (`New master` adds the next letter, `Untitled`, `not used yet`; spec §6 M2) and folded (head button, `aria-expanded` / `aria-controls`) until M5 keeps it per book.
3. `MasterPaper` (`master`, `width`): rd-design `GridUnder` (read-only) plus A's heads and chips, B's title, a new master A's grid and chips (kit.js `masterEl`, `masterNewEl`); values ported from kit.css 76–109 and spec §3.
4. `MasterCell`: rest and hover (`:hover`, or the scenario's `under`, spent on the first pointer move); no "…" until M3 gives it a menu; no open (M8). `NewMasterCell` is a `button` with hover and the kit's focus ring.

## Touch-set & Test Plan

| File                                                     | Why               |
| -------------------------------------------------------- | ----------------- |
| `uikit/next/src/masters/MasterPaper/MasterPaper.tsx`     | new               |
| `uikit/next/src/masters/MasterPaper/MasterPaper.css`     | new               |
| `uikit/next/src/masters/MastersRow/MastersRow.tsx`       | new               |
| `uikit/next/src/masters/MastersRow/MastersRow.css`       | new               |
| `uikit/next/src/masters/demo/state.ts`                   | `rowOf`           |
| `uikit/next/src/masters/scenarios/masters-row/01-row.ts` | MR01, MR02        |
| `uikit/next/src/book/Flatplan/Flatplan.tsx`              | `above`           |
| `uikit/next/src/book/demo/BookDemo.tsx`                  | `BookStart.above` |
| `e2e/kit-next-masters-row.spec.ts`                       | new               |

- Tests: e2e per Done when; masters-tags and kit-next-book-* unchanged.
