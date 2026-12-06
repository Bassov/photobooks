## Proposal

Roadmap: `docs/roadmap/P5/rd-finish-uploads.md` (scope / Done when / Browser). Design: Designer spec `rd-finish` §3, §4.4, §5 (IP, SE, FS06), §6 N6; Studio hand-off `rd-finish` 4.4, 4.6, 4.7.

### Scope out

- The Finish button, its tooltips, toasts and hidden runs (N7 `rd-finish-button`, #826; it owns `FinishDemo.tsx`).
- The pages in `kit-next-widths` and the screen's shot (N8); the old kit and `src/`.

### Delta / Risk

- UI observables locked by e2e: at rest (IP02, SE01), every row-card state (IP01–IP08, SE02–SE07, FS06), the run to Done under `page.clock`, `Copied` for 2000 ms without moving the line, the turns' tooltips, a result shown once after close and open.
- Until N7 lands, nothing on main reopens the sheet: a guarded stand-in in `UploadsHost` reopens it from the Finish button only when the button itself did not; follow-up: drop it after N7.
