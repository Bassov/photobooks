## Implementation

- [x] 1. A refused re-grant keeps the photo folder withheld and marks it refused (`photoRootSession.ts` + unit tests). Evidence: `src/editor/photoRootSession.test.ts` "a refused regrant keeps the folder withheld…", "a refusal ends with the ask…"; c11fd854.
- [x] 2. Kit `TrayNotice` kind `refused` (words, button, Finish tip) + unit test. Evidence: `uikit/src/book/TrayNotice/TrayNotice.test.ts`; c11fd854.
- [x] 3. Tray shows the refused notice; `Check for new photos` asks Chrome while the folder is withheld (+ unit tests). Evidence: `src/polka/editor/tray/TrayHost.test.tsx` "a refused ask says so…"; c11fd854.
- [x] 4. Review `Check the folder again` asks Chrome while the folder is withheld (+ unit test). Evidence: `src/polka/editor/missing/ReviewHost.test.tsx` "Check the folder again while Chrome withholds…"; c11fd854.
- [x] 5. e2e `polka-trip-refused.spec.ts` walks the tester's steps; F1 of `polka-folder-change-keeps-pages.spec.ts` follows the kept button. Evidence: R1 failed before the fix (notice not found), passes after; F1 passes; c11fd854.

## Manual test scenarios

1. The task's steps: My books + Trip, reopen, allow My books, refuse Trip → the tray says access to Trip was refused, the files are still there, `Allow access to Trip` stays, no "missing"; pressing it asks again.
