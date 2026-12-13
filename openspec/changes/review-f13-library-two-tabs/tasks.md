## Implementation

- [x] 1. e2e `library-two-tabs.spec.ts`: template, print preset, site setting across two tabs (3/3 red with `src/` = origin/main: T1, P1, site title lost; 3/3 green here).
- [x] 2. `updateLibrary(change)` in the storage contract; FSA under the library Web Lock, posting a BroadcastChannel notice; memory adapter (`libraryWriteLock.test.ts`).
- [x] 3. `createLibraryFieldStore.update(change)` + re-read on another tab's notice; templates / print profiles / site settings use changes (`libraryFieldStore.test.ts`).
- [x] 4. `freezeForExport` and `createLibrary` write through a change; ESLint gate on whole-meta writes (probe: 2 errors on object / variable arguments, 0 on an arrow).

## Manual test scenarios

1. N/A: no UI change; two-tab behaviour is covered by the e2e (manual-qa drives one page).
