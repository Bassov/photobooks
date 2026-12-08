## Decisions

1. M238: `openFromSpread` holds ONE state `{ book, open }`; the `MasterEditor` setter writes that book. The spread host gets `masters` (`SpreadPanel` select, grid) and `onMaster` (the spread's pick goes to `of`). `Whole book` mounts `editDemo()` with the new `book` prop.
2. M239: `editDemo` saves `.pk-flatplan` scrollTop as a master opens (`back.scroll`); `tagDemo` restores it in a layout effect and one frame later (the grid refits), then focuses the tag, its pages read from the scenario's book (`start.book`), not the sample.
3. M240: `MasterSurface` names the `role="application"` table `Master X` in a layout effect on the master; `DesignTable` unchanged.
4. No new tokens or primitives; UI ref is the existing kit surfaces.

## Touch-set & Test Plan

| File                                                     | Why                         |
| -------------------------------------------------------- | --------------------------- |
| `uikit/next/src/masters/demo/OpenFromSpread.tsx`         | one book state              |
| `uikit/next/src/masters/demo/ItemDemo.tsx`               | masters + pick to the book  |
| `uikit/next/src/masters/demo/SpreadPanel.tsx`            | select from the book        |
| `uikit/next/src/masters/demo/EditDemo.tsx`               | `book` prop, scroll saved   |
| `uikit/next/src/masters/demo/TagDemo.tsx`                | scroll restored, tag lookup |
| `uikit/next/src/masters/MasterSurface/MasterSurface.tsx` | table name                  |
| `e2e/kit-next-masters-r75-master-return.spec.ts`         | new spec                    |
| `docs/roadmap/P5/rd-masters-r75-master-return.md`        | item scope                  |
| `docs/roadmap.md`                                        | item index line             |

- Tests: e2e only (reuses `MasterEditor`, `renameMaster`): M238 sequence; M239 Done / Esc / keyboard × two books (scroll ±1, focus, `elementsFromPoint` hit); M240 on 11 open-at-start scenarios + paged to B. Existing masters / missing-files specs re-run.
