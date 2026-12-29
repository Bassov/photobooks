## Implementation

- [x] 1. Reproduce: `e2e/polka-interrupted-import-dates.spec.ts` holds a read of 200 dated JPEGs at 96, reloads, reads on; on main 96 of 200 dated (fails), with the fix 200.
- [x] 2. `src/editor/readMissingDates.ts`: after a rescan's priority phase, the folder's JPEGs without `meta` get the head pass in slices of 16 with a paint between; stops when the run is cancelled (`readMissingDates.test.ts`).
- [x] 3. A lost photo list is noted on the loaded book (`bookLoad.ts`, worker reply `listLost`, `photoList.ts`); the open says "The photo list could not be read. Photos on your pages are safe." on the table's status line (`editorStatus.ts` `openedStatus`, `status.ts`). Tests: `src/project/photoList.test.ts`, `src/project/fsa/bookLoadWorkerClient.test.ts`, `src/polka/editor/frame/status.test.ts`; commit 43bcd4c3.
- [x] 4. `e2e/polka-interrupted-import-dates.spec.ts` (commit 43bcd4c3): a lost list, wide (1440×900) and narrow (1024×768): the line's words and paint on top, the tray refills, every photo dated (fails on main: no line; without task 2, 0 of 40 dated).

## Manual test scenarios

1. Reload in the middle of a 200-photo read → Polka reads on; every photo has its date and camera (spec test 1).
2. Lost photo list, wide → the line at the table's bottom left, painted on top; tray refills; all dated.
3. Lost photo list, narrow → same, inside the window.
