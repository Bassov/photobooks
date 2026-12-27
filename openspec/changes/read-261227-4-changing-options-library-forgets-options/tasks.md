## Implementation

- [x] 1. Failing test first: `src/editor/finish/pdfOptions.test.ts` "a book of another library keeps its options when this library writes" (failed before the fix: `x` read the default single / bleed on).
- [x] 2. `writePdfOptions` keeps every other entry and drops its `libraryIds` parameter; its tests move to the new signature (`pdfOptions.test.ts`).
- [x] 3. `usePdfOptions` no longer lists the open library; its test of a book of another library replaces the two listing tests (`usePdfOptions.test.ts`).

## Manual test scenarios

N/A: a localStorage merge, shown by the unit tests (brief: Browser check N/A).
