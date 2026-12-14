## Implementation

- [x] 1. `libraryActivation`: host gains `getLibraryLabel`, `peekLibraryHandle`, `libraryFolderMissing`, `setLibraryMissing`; `tryRestore` keeps a remembered not-found library (no `clearStaleRestoreState`) and sets `libraryMissing`; binds clear it; `checkLibraryFolder` covers case (b). Tests: `libraryActivation.test.ts` "tryRestore non-permission recall goes to welcome" (flipped), "keeps a granted library whose folder reads NotFoundError", "retryLibrary …", "changeLibraryFolder (openLibrary) clears libraryMissing", "checkLibraryFolder …", "openBookFromHome: a not-found book read …".
- [x] 2. `projectSession`: `libraryMissing` in the snapshot, `retryLibrary()`, root probe, (b) hooks in `listLibraryBooks` / `loadLibraryBook`. Tests: `projectSession.test.ts` "an empty listing of a library whose folder is gone …", "retryLibrary keeps a gone folder missing …".
- [x] 3. `duplicateBookInLibrary`: `(copy)`, `(copy 2)`… first free number, trimmed case-exact comparison. Tests: `projectSession.test.ts` "names copies …", "fills a gap …", "compares copy titles trimmed and case-exact".

## Manual test scenarios

N/A (no UI; the session facts are pinned by unit tests).
