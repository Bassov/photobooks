## Implementation

- [ ] 1. `book/demo/useLayouts.ts`: extra layouts, `fittingFor`, the hook (kept, preview, shuffle, keys, the move window)
- [ ] 2. `book/LayoutThumb/` live thumb with the plain tooltip 14 px above and hover callbacks; the move CSS
- [ ] 3. `SpreadBar` props for live layouts and Shuffle (off state); `BookDemo` wiring (shown layout, photo order, selection mapping, `BookStart.book`)
- [ ] 4. Scenarios LS01, LS02 (`book/scenarios/layouts-shuffle/01-layouts-bar.ts`)
- [ ] 5. `e2e/kit-next-book-layouts-bar.spec.ts`

## Manual test scenarios

1. LS01: hover `Four on a line` → lifted, tooltip, spread changes; leave → back; click → kept; Shuffle, `S`, `Shift [`, `Shift ]`.
2. LS02: Shuffle off, one thumb, `All layouts` stays.
