## Implementation

- [ ] 1. `toneOf` / `ratioOf` in `frame/demo/sampleBook.ts` with unit tests
- [ ] 2. `SpreadPaper`: ground on the slot / `.pk-slot-in`, `Picture`, Fit's ground box, `data-ratio`
- [ ] 3. `PhotoTile` on `Picture` with `tone` (tray passes it); no-tone shadow rule; `data-loaded` callers move to `data-pic="there"`
- [ ] 4. Inspector thumb, `Carried`, `PhotoPiece` grounds and `Picture`
- [ ] 5. `photoUnder` reads the ratio from the data
- [ ] 6. Scenarios `Photos arriving` (tray-photos, spread-list-panel), `A photo arriving` (pasteboard-workspace) via `heldDemo`
- [ ] 7. `e2e/kit-next-demo-wait-paper.spec.ts`: Spec 8 checks 1–5, 8; `kit-next-book-paper.spec.ts` lines moved

## Manual test scenarios

1. `#/feature/pasteboard-workspace?scenario=A photo arriving`: the frame of 05 flat in its tone, chrome drawn.
2. `#/feature/spread-list-panel?scenario=Photos arriving`: cells in colour where held, pictures elsewhere.
3. `#/feature/tray-photos?scenario=Photos arriving`: tiles in colour, placed at 0.38 with the tick.
