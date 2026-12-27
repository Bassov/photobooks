# Mutation excludes

Each `!` pattern in `stryker.config.mjs` `mutate` has one reason here (kept in this file so excludes stay reviewable in one place).

- `!src/**/*.{test,spec}.{ts,tsx}` — tests are not production code
- `!src/**/*.{bench,benchmark}.{ts,tsx}` — benches are not production code
- `!src/**/*.d.ts` — declarations have no runtime behavior
- `!src/**/*.test-helpers.ts` — test helpers are not production code
- `!src/core/testing/**` — fixtures for tests
- `!src/project/fsa/bookLoad.worker.ts` — onmessage wrapper; logic lives in bookLoad.ts
- `!src/editor/previewAspect.ts` — JPEG SOF aspect restore covered by unit tests; non-JPEG path only delegates to `processAsset` (mutated via `assetPool`)
- `!src/editor/upgradeSessionAssets.ts` — identity upgrade on adopt locked by `upgradeSessionAssets.test.ts` via `attachMemoryLibraryForTests` / public adopt path
- `!src/editor/photoRootSession.ts` — photo-folder bind/restore/re-grant orchestration; locked by `photoRootSession.test.ts` + directory-picker e2e
- `!src/assets/scanWalk.ts` — worker-safe directory walk dual-path; high unit NoCoverage on handle.kind branches; locked by `scanWalk` / `scanRoot.worker` tests
- `!src/photo/directoryHandleFromFiles.ts` — VITE_TEST_FIXTURES setInputFiles folder-handle double only (not product UI); locked by `directoryHandleFromFiles.test.ts` + bulk filmstrip e2e
