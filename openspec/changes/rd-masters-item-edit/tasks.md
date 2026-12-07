## Implementation

- [ ] 1. Texts model on `Master` (A's heads, B's title) and `MasterPaper` drawing them
- [ ] 2. `TextSection` `parts`; `MasterTextPanel` (Text, Frame, `layer n of m`, the `Spread` part's pages)
- [ ] 3. `MasterSurface`: texts as frames, selection, nudge, move/size, typing, the Text tool (controlled `MasterBar`), `#` inert, Esc order; `EditDemo` lifts texts
- [ ] 4. Scenarios ME04, ME06, ME07, ME08, ME10 (scenario zoom), page names
- [ ] 5. `e2e/kit-next-masters-item-edit.spec.ts`

## Manual test scenarios

1. `#/full/parent-spreads?scenario=Item selected at Fit`: four handles outside the head, the panel `Text` / `Master A, left page`, Insert `Title` `Spread`.
2. Master A: a click on a `#` chip selects nothing; `T`, a drag on the right page: a text frame, typing fills it.
3. `Chapter title typed in`: type, Esc ×3: the row's B picture shows the typed title.
