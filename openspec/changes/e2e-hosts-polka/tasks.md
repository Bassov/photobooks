## Implementation

- [x] 1. `e2e/fixtures/polkaHost.ts`: Polka's host for the shared helpers (`?ui=polka` URL, `main.po-root[data-surface]`, a session ready state in place of `book-size` "· saved", the Finish sheet's cards, adopting the open book into an OPFS library).
- [x] 2. Polka forms of the five helpers: `openPolkaPrintFixture` + `polkaPrint` (printJob), `openPolkaFixture` + `polkaExportToDone` + `polkaPublishToDone` (siteExport), `openPolkaSessionEditor`, `openPolkaLibraryBook`, `createBookViaPolkaLibrary`; the old forms keep their names, marked old-tree until `polka-only`.
- [x] 3. Hooks: `?testLibrary`, `?fixture=painter` and `__photobooksProject` already come from `startProductSession`, which both trees call; nothing moved out of `App.tsx`.
- [x] 4. `polka-cover-pdf`, `polka-site-output`, `polka-settings` run on Polka (no `ui=old`); `polka-start-books` already did; `e2e/polka-hosts.spec.ts` uses the three editor entries.

## Manual test scenarios

N/A: test hosts only, no interface change (item Browser check: N/A).
