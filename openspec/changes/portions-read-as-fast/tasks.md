## Implementation

- [x] 1. `withWalkedFiles` (`src/editor/importBodyReads.ts`): a walked entry gets the `File` its path names now, `IMPORT_BODY_READ_CAP` lookups in flight; a gone file, an unwanted entry and an entry with a File stay as they are (`importBodyReads.test.ts` `withWalkedFiles`).
- [x] 2. `startFolderWalk` (`src/editor/session/bookFromFolder.ts`) looks each portion's photos up as it comes, in the walk's order; the walk ends once they are looked up (`bookFromFolder.test.ts` "the read takes each photo’s File").
- [x] 3. `FolderWalk.next` hands every portion ready since the last call over in one list: one batched read per run, its batches counted on (`bookFromFolder.test.ts` "read in one run").

## Manual test scenarios

1. A new book from a folder of 1,000 photos: the editor at once, the tray count rises to 1,000, a reload in the middle reads on (stage 9 walk; steps, what was seen and screenshot names below).
