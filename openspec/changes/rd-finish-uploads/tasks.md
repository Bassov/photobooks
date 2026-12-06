## Implementation

- [x] 1. `CopyLine` (34 tall, ellipsis, `Copy link` / `Copy` → `Copied` 2000 ms, no shift) — `e2e/kit-next-finish-uploads.spec.ts` IP05, SE04
- [x] 2. Row-card states and moves (`state.ts`, `uploads.ts`, `run.ts` clocks and steps, `words.ts`) — IP02, SE02 runs to Done
- [x] 3. `UploadsHost` (states above the sheet, result shown once) and `scenarios.ts` wiring — IP04, IP05, SE04 close and open
- [x] 4. Publish and website cards in every state, the turns and both tooltips (`FinishCards.tsx`, `OutcomeCard`) — IP01–IP08, SE01–SE07
- [x] 5. Scenarios IP01, IP03–IP08, SE02–SE07, FS06 — FS06

## Manual test scenarios

1. `/uikit/next/#/full/in-app-publish?scenario=Publishing` at 1440 × 900: 64 %, `Publishing…` busy; it runs on to Published; `Copy link` reads `Copied` for 2 s, the line does not move.
2. `/uikit/next/#/full/static-export?scenario=Waiting`: `Choose folder…` off, its tooltip on hover; it comes back when the book is online.
3. `/uikit/next/#/full/static-export?scenario=Saved`: Esc, then Finish: the card is at rest with its folder.
