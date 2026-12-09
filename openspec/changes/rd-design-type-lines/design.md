## Decisions

1. `PaperText` `fit?: number` → `--pk-lines` on the lines' `<div>` (still the box's first child); CSS line 83:
   `max-height: calc(var(--pk-lines, 2) * 1.2em)`. No `fit` → 2, today's look; it is a measure dependency too.
2. `titleLines(hMm) = max(1, floor((H / 560 × 100 − 0.7) / 2.64 + 0.001))` in `TextFrame.tsx`; Title only.
3. Host millimetres: `TextFrameOf.h?` (fraction of the 210 mm spread height). `DesignSurface` already passes the
   whole `DesignFrame` as `of`, so Design and a master's page get `fit` with no `DesignSurface.tsx` change (`frame` is
   a turned frame's own box, so it can't be used).
4. Unchanged callers (default 2): `SpreadPaper` (sample Title 39.8 mm → 2), `MasterPaper` (one-line chapter title),
   `MasterText` (live lane; box WHOLE). A master's 4.4cqw title is counted by the spread Title's line (noted in PR).
5. No new tokens (CSS var `--pk-lines` only); `ui-review` on the kit stand.

## Touch-set & Test Plan

| Path                                                              | Why                  |
| ----------------------------------------------------------------- | -------------------- |
| `uikit/next/src/book/SpreadPaper/PaperText.tsx`                   | `fit` → `--pk-lines` |
| `uikit/next/src/book/SpreadPaper/SpreadPaper.css`                 | clip                 |
| `uikit/next/src/design/TextFrame/TextFrame.tsx`                   | `titleLines`, `of.h` |
| `uikit/next/src/design/TextFrame/TextFrame.test.ts`               | unit                 |
| `uikit/next/src/design/scenarios/text-frames/01-text-frames.ts`   | TX09–TX12            |
| `uikit/next/src/masters/scenarios/parent-spreads/04-item-edit.ts` | nn 11                |
| `e2e/kit-next-design-type-lines.spec.ts`                          | D27 checks           |

- Tests: unit `titleLines` (39.8 → 2, 45.5 → 2, 48.3 → 3, 51.2 → 3, 84.5 → 5, 2 → 1); e2e Spec §3 D27. No
  scenario-count pins for these pages.
