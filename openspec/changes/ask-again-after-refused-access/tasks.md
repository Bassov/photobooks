## Implementation

- [ ] 1. A refused re-grant keeps the photo folder withheld and marks it refused (`photoRootSession.ts` + unit tests).
- [ ] 2. Kit `TrayNotice` kind `refused` (words, button, Finish tip) + unit test.
- [ ] 3. Tray shows the refused notice; `Check for new photos` asks Chrome while the folder is withheld (+ unit tests).
- [ ] 4. Review `Check the folder again` asks Chrome while the folder is withheld (+ unit test).
- [ ] 5. e2e `polka-trip-refused.spec.ts` walks the tester's steps; F1 of `polka-folder-change-keeps-pages.spec.ts` follows the kept button.

## Manual test scenarios

1. The task's steps: My books + Trip, reopen, allow My books, refuse Trip → the tray says access to Trip was refused, the files are still there, `Allow access to Trip` stays, no "missing"; pressing it asks again.
