## Implementation

- [x] 1. `fonts.ts`: `useFontReader` (120 ms, `&read=`, real read, name match, fresh family), `readDelay` — e2e `120 ms`, `the way in`
- [x] 2. `FontList`: hidden input, Cancel, busy row, status line, focus on the new row, the scrollport in its room with hairlines, the foot slot, long names (tooltip) — e2e CV22, CV26, `focus`
- [x] 3. `FontButton.css`: 168 wide, the name cut at 126 — e2e CV26 long names
- [x] 4. Wiring: `CoverBar` holds the reader; `CoverDemo` start fields and the answer (cover + one Undo step via `text.ts` `record`) — e2e `Esc during the read`, `the way in` (Undo)
- [x] 5. Scenarios CV22, CV23, CV26 — `22-cover-font-adding.ts`
- [x] 6. `e2e/kit-next-cover-font-adding.spec.ts` (CV22, CV23, CV26) — 11/11 green

## Manual test scenarios

1. `#/full/cover-editor?scenario=Title%20font%20list&read=600`: add the sample font; busy row after 120 ms, then `Lato` with the tick, focus on it.
2. `Font file being added`: the busy row with the ring, `Adding…`, the file name.
3. `Many fonts, short window`: only the rows scroll; hairlines at the edges with rows beyond.

Kit-only change: `pnpm agent manual-qa` cannot drive the kit; covered by `e2e/kit-next-cover-font-adding.spec.ts` (all three walked with the file chooser and the page clock, 11/11 OK), `kit-next-cover-*` + `kit-next-pages` 93/93 OK, `pnpm uikit:qa:quick` 63/63 OK.
