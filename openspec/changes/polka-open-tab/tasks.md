## Implementation

- [ ] 1. Tab title in Polka's editor surface (`useBookTabTitle`), unit test.
- [ ] 2. `PolkaApp` installs the stale-chunk window recovery, unit test.
- [ ] 3. `PreviewChunkBoundary` around the lazy Preview with the kit toast and manual Reload, unit tests.
- [ ] 4. e2e `e2e/polka-open-tab.spec.ts`: title follows open / rename / Books; 404 Preview chunk → one reload with the edit kept; second failure → Reload.
- [ ] 5. `editor-shell` delta: tab title names the open book.

## Manual test scenarios

1. Open a book in Polka (`/?ui=polka`), rename it in the bar, go back to Books: the tab title reads `<book>, Polka`, then the new name, then `Polka`.
