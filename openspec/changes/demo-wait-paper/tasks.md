## Implementation

- [x] 1. `toneOf` / `ratioOf` in `frame/demo/sampleBook.ts` with unit tests (`sampleBook.test.ts`)
- [x] 2. `SpreadPaper`: ground on the slot / `.pk-slot-in`, `Picture`, Fit's ground box, `data-ratio` (e2e checks 1, 4, 8)
- [x] 3. `PhotoTile` on `Picture` with `tone` (tray passes it); no-tone shadow rule; `data-loaded` callers move to `data-pic="there"` (check 5; lists, frame-tray, rd-frame-tray-demo specs)
- [x] 4. Inspector thumb, `Carried`, `PhotoPiece` grounds and `Picture`
- [x] 5. `photoUnder` reads the ratio from the data
- [x] 6. Scenarios `Photos arriving` (tray-photos, spread-list-panel), `A photo arriving` (pasteboard-workspace) via `heldDemo`
- [x] 7. `e2e/kit-next-demo-wait-paper.spec.ts`: Spec 8 checks 1–5, 8; `kit-next-book-paper.spec.ts` passes unchanged (the ground lies under an opaque picture, so no line moves)

## Manual test scenarios

1. `#/feature/pasteboard-workspace?scenario=A photo arriving`: the frame of 05 flat in its tone, chrome drawn.
2. `#/feature/spread-list-panel?scenario=Photos arriving`: cells in colour where held, pictures elsewhere.
3. `#/feature/tray-photos?scenario=Photos arriving`: tiles in colour, placed at 0.38 with the tick.

Kit-only change: `pnpm agent manual-qa` drives the prod editor, not `/uikit/next/`; each scenario is walked by
`e2e/kit-next-demo-wait-paper.spec.ts` at 1440 × 900 with paint probes.

- OK 1 (check 1: slot 692 × 519 `rgb(181, 158, 128)`, `data-pic="wait"`, page number, pager, `88 of 91 placed`)
- OK 2 (check 5: cell 133 × 99.75 in tone, 06 there; the last cell lazy, waiting, not asked)
- OK 3 (check 5: tile 03 `rgb(69, 66, 50)` at 0.38 with the 14 px tick and contact shadow; tile 90 `rgb(73, 76, 52)`; 88, 01 there)
