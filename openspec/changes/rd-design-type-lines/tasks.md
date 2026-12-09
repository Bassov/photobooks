## Implementation

- [x] 1. `PaperText` `fit` → `--pk-lines` on the lines' `<div>`; `SpreadPaper.css` clips at `calc(var(--pk-lines, 2) * 1.2em)`.
- [x] 2. `TextFrame`: `titleLines(hMm)`, `TextFrameOf.h`; pass `fit` for a Title; unit test.
- [x] 3. Scenarios TX09–TX12 (`text-frames` 8 → 12) and `parent-spreads` nn 11 "Item typed in".
- [x] 4. `e2e/kit-next-design-type-lines.spec.ts` (Spec §3 D27); scenario-list pins updated.

## Manual test scenarios

1. `text-frames` Typing: drag the S handle down to the guide (155 px) slowly: at ~20 px the `+` and `1 line hidden`, at ~40 px the third line shows and both go; let go, Ctrl Z: back to two lines and the `+`.
2. `text-frames` TX10–TX12: the small Body frame typed in at Fit and at 160 %.
