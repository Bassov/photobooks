## Implementation

- [x] 1. Bind the folder (marked as an unfinished read) before the first photo is read; end the mark after the read / after the making's placing (`bookFromFolder.test.ts` "binds the folder as a making before the first photo…", "stops the running rescan, registers the folder…").
- [x] 2. Restore / regrant / Check for new photos read on a marked read as `Reading photos`, place a cut-short making, then drop the mark (`photoRootSession.test.ts` "a read a reload cut short"; `useTrayRun.test.ts`).
- [x] 3. A failed making removes its binding and book (`bookFromFolder.test.ts` "a making that throws leaves nothing…").
- [x] 4. e2e: reload before the first photo and mid-read, read held by `window.__pbHoldRead` (`e2e/polka-reload-read.spec.ts`); #1428 / #1434 waits removed.

## Manual test scenarios

1. Make a book from a folder of 100 photos, reload while it reads: the reading goes on (`Reading photos` row), every photo ends in the tray once, the pages fill.
   - problem (tool): `pnpm agent manual-qa` stops at the welcome screen (`start-session` click intercepted by its header), before any folder is picked; not a product result.
   - OK (e2e stand-in): `e2e/polka-reload-read.spec.ts` reloads before the first photo (20) and mid-read (40, held after 2 batches): `Reading photos` row only, every photo once, painted, none missing, pages filled.
