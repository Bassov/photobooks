## Implementation

- [ ] 1. e2e `library-two-tabs.spec.ts`: template, print preset, site setting across two tabs (red on main).
- [ ] 2. `updateLibrary(change)` in the storage contract; FSA under the library Web Lock, posting a BroadcastChannel notice; memory adapter.
- [ ] 3. `createLibraryFieldStore.update(change)` + re-read on another tab's notice; templates / print profiles / site settings use changes.
- [ ] 4. `freezeForExport` and `createLibrary` write through a change; ESLint gate on whole-meta writes.

## Manual test scenarios

1. N/A: no UI change; two-tab behaviour is covered by the e2e (manual-qa drives one page).
