## Implementation

- [ ] 1. `making/makingModel.ts` + unit tests: show store and phases, photos, sort cells, flight plan, placing, toast.
- [ ] 2. `making/MakingHost.tsx`, `making/making.css`, `slots/Making.tsx`: the kit's `Making`, status line, `Skip`,
      reduced motion, closing toast; `making/testing/makingTestApi.ts` seam.
- [ ] 3. `tray/TrayHost.tsx`: `placing` and the toast's `Show`.
- [ ] 4. `e2e/polka-book-making.spec.ts`: K1–K5.

## Manual test scenarios

1. Make a book from a folder of 12 photos: they land on the table as read, sort, fly into the whole book; toast.
2. Press a key while it reads: the whole book stands at once; the tray keeps counting.
