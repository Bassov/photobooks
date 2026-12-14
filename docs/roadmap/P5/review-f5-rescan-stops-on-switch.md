# review-f5-rescan-stops-on-switch

Tag: lite
Milestone: P5
Title: Bug: /next-roadmap-item review-f5-rescan-stops-on-switch
Status: done

## Scope

- [ ] A folder re-scan / folder import still running when the user leaves a book stops, and none of its writes (list-first placeholders, verify patches, import batches) land in, or get saved into, the next book opened. Source: outside code review finding #5 (verifier section "## 5.").
- `startFolderRescan` binds its run to the book open at start and stops after every await once the book changed or the run was cancelled; `importScannedEntriesInBatches` checks a cancel callback and the book id before each batch; `leaveEditorForLibrary` calls `cancelFolderRescan`, which also clears the re-scan progress.
- **Done when:** a test where book A's re-scan is still running, the user goes to the Library and opens book B: B's gallery and B's saved book have 0 of A's photos (fails on main); reopening A still imports all of A's photos; batch tests stop the batch loop on a book switch and on cancel. ≤6 product source files.
- **Browser check:** none (no UI change; covered by unit/integration tests in `src/editor/folderRescanBookSwitch.test.ts` and `src/editor/folderImportBatches.test.ts`).
