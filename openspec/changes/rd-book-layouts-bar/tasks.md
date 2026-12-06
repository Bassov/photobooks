## Implementation

- [x] 1. `book/demo/useLayouts.ts`: extra layouts, `fittingFor`, the hook (kept, preview, shuffle, keys, the move window) — e2e `kit-next-book-layouts-bar` (Shuffle / keys test)
- [x] 2. `book/LayoutThumb/` live thumb with the plain tooltip 14 px above and hover callbacks; the move CSS — e2e (hover / leave / click test, 240 ms samples)
- [x] 3. `SpreadBar` props for live layouts and Shuffle (off state); `BookDemo` wiring (shown layout, photo order, selection mapping, `BookStart.book`) — e2e LS01, LS02
- [x] 4. Scenarios LS01, LS02 (`book/scenarios/layouts-shuffle/01-layouts-bar.ts`) — e2e opens both
- [x] 5. `e2e/kit-next-book-layouts-bar.spec.ts` — 4 passed

## Manual test scenarios

1. LS01: hover `Four on a line` → lifted, tooltip, spread changes; leave → back; click → kept; Shuffle, `S`, `Shift [`, `Shift ]`.
2. LS02: Shuffle off, one thumb, `All layouts` stays.

- OK (e2e, real pointer and keys): LS01 and LS02 in `e2e/kit-next-book-layouts-bar.spec.ts` at 1440 × 900, the previewed layout checked by paint. `pnpm agent manual-qa` waits for the product editor and cannot drive the kit (kit-only item): kit `uikit:qa:quick` 63 passed, 0 console errors.
