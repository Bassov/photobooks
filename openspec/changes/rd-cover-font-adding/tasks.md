## Implementation

- [ ] 1. `fonts.ts`: `useFontReader` (120 ms, `&read=`, real read, name match, fresh family), `readDelay`
- [ ] 2. `FontList`: hidden input, Cancel, busy row, status line, focus on the new row, the scrollport in its room with hairlines, the foot slot, long names (tooltip)
- [ ] 3. `FontButton.css`: 168 wide, the name cut at 126
- [ ] 4. Wiring: `CoverBar` holds the reader; `CoverDemo` start fields and the answer (cover + one Undo step via `text.ts` `record`)
- [ ] 5. Scenarios CV22, CV23, CV26
- [ ] 6. `e2e/kit-next-cover-font-adding.spec.ts`

## Manual test scenarios

1. `#/full/cover-editor?scenario=Title%20font%20list&read=600`: add the sample font; busy row after 120 ms, then `Lato` with the tick, focus on it.
2. `Font file being added`: the busy row with the ring, `Adding…`, the file name.
3. `Many fonts, short window`: only the rows scroll; hairlines at the edges with rows beyond.
