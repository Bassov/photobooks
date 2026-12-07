## Decisions

1. `EditDemo` (`editDemo({ edit })`) holds the open master and its opener (`{ row }` or `{ tag }`). Closed it renders `tagDemo({ row: true })`, whose component takes optional `onEdit` and `back` props (initial book, focus); without them it is unchanged. `Done`, Esc and `Whole book` remount the whole book with the book it left and focus on the opener (`MastersRow focusAt`; the tag's button by name).
2. `MasterSurface` renders rd-frame's frame, `Table`, `DesignTable` and `DesignSurface` as they are: the master's grid (`masterGrid`, exported from `MasterPaper`), no frames, its texts and `#` chips in an inert layer over the paper (M11 makes them frames); the tray hidden by a wrapper rule; the top inset puts the spread where the roadmap pins it.
3. `SpreadBar` gains optional `onPrevious`, `onNext`, `isFirst`, `isLast` for its `Pager` (additive).
4. `EditBand` copies `.k-band` with tokens `--ink`, `--paper`, `--r-in` (radius 6); `Done` is a plain button (the kit's `Button` has no 26 size).

## Touch-set & Test Plan

| Path                                                         | Why         |
| ------------------------------------------------------------ | ----------- |
| `uikit/next/src/masters/EditBand/EditBand.tsx`               | new         |
| `uikit/next/src/masters/EditBand/EditBand.css`               | new         |
| `uikit/next/src/masters/MasterSurface/MasterSurface.tsx`     | new         |
| `uikit/next/src/masters/MasterSurface/MasterSurface.css`     | new         |
| `uikit/next/src/masters/demo/EditDemo.tsx`                   | new host    |
| `uikit/next/src/masters/demo/TagDemo.tsx`                    | props       |
| `uikit/next/src/masters/MasterPaper/MasterPaper.tsx`         | export      |
| `uikit/next/src/frame/SpreadBar/SpreadBar.tsx`               | pager props |
| `uikit/next/src/masters/scenarios/parent-spreads/01-edit.ts` | ME01, ME02  |
| `uikit/next/src/pages/rd-masters.ts`                         | rename      |
| `e2e/kit-next-pages.spec.ts`                                 | pin moves   |
| `e2e/kit-next-masters-edit.spec.ts`                          | new         |

- Tests: e2e (kit): ME01 / ME02 boxes, colours, band paint, no `Photos` region; opening from the row and a tag's menu; `Done` / Esc / `Whole book` back with focus; pager arrows. Empty: N/A. Skill `ui-review` before push.
