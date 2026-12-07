## Implementation

- [x] 1. Texts model on `Master` (A's heads, B's title) and `MasterPaper` drawing them — `masters.ts` `textsOf`; e2e ME06 (row picture), `kit-next-masters-row` MR01
- [x] 2. `TextSection` `parts`; `MasterTextPanel` (Text, Frame, `layer n of m`, the `Spread` part's pages) — e2e ME08 panel, Insert Spread `3–4` / `1–2`
- [x] 3. `MasterSurface`: texts as frames, selection, nudge, move/size, typing, the Text tool (controlled `MasterBar`), `#` inert, Esc order; `EditDemo` lifts texts — e2e chips, ME07, Esc order
- [x] 4. Scenarios ME04, ME06, ME07, ME08, ME10 (scenario zoom), page names — `04-item-edit.ts`
- [x] 5. `e2e/kit-next-masters-item-edit.spec.ts` — 8 tests green; masters / design / pages / index 253 green

## Manual test scenarios

1. `#/full/parent-spreads?scenario=Item selected at Fit`: four handles outside the head, the panel `Text` / `Master A, left page`, Insert `Title` `Spread`.
2. Master A: a click on a `#` chip selects nothing; `T`, a drag on the right page: a text frame, typing fills it.
3. `Chapter title typed in`: type, Esc ×3: the row's B picture shows the typed title.

OK 1–3: walked in Playwright at 1440 × 900 (screenshots of ME08 and ME06 read: handles outside the head's line, the panel as `10e`; B's title fits its box after the box fix). `pnpm agent manual-qa` drives the product editor, not the kit: kit evidence is `uikit:qa:quick` (63 passed) and the e2e above.
