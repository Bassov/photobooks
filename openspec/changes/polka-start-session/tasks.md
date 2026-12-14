## Implementation

- [ ] 1. `libraryActivation`: host gains `getLibraryLabel`, `peekLibraryHandle`, `libraryFolderMissing`, `setLibraryMissing`; `tryRestore` keeps a remembered not-found library (no `clearStaleRestoreState`) and sets `libraryMissing`; binds clear it; `checkLibraryFolder` covers case (b).
- [ ] 2. `projectSession`: `libraryMissing` in the snapshot, `retryLibrary()`, root probe, (b) hooks in `listLibraryBooks` / `loadLibraryBook`.
- [ ] 3. `duplicateBookInLibrary`: `(copy)`, `(copy 2)`… first free number, trimmed case-exact comparison.

## Manual test scenarios

N/A (no UI; the session facts are pinned by unit tests).
