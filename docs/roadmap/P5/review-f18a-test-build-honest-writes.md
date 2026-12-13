# review-f18a-test-build-honest-writes

Tag: lite
Milestone: P5
Title: Bug: /next-roadmap-item review-f18a-test-build-honest-writes
Status: done

## Scope

Outside code review, finding #18 part a (verifier narrowing wins). Under `TEST_FIXTURES_FLAG` (`VITE_TEST_FIXTURES=1`, the Playwright build) `rememberSourceRootHandle` reported success when the IndexedDB write of a source-root handle failed, and reads preferred an in-memory map over what IndexedDB held. So e2e ran a build that differed from production on handle persistence. Also `stryker.config.mjs` excluded `src/editor/PasteboardEmptyGuidance.tsx`, which does not exist.

- [ ] Under the flag, a failed IndexedDB write of a source-root handle is reported as a failure (unit test fails on main, passes after)
- [ ] Under the flag, reads return what IndexedDB holds, with no in-memory override (unit test)
- [ ] e2e picker doubles (plain objects with methods, not cloneable) go through an explicit, named test seam that still writes to IndexedDB and still surfaces a failed write
- [ ] The stale `PasteboardEmptyGuidance.tsx` mutation exclude is removed from `stryker.config.mjs`, `quality/gates.json` and `stryker.mutate.md`; other excludes stay
- [ ] Every caller of the handle write/read path is listed in the PR body as fixed or unaffected, with a reason
- **Browser check:** none (no UI change); e2e `import-relink-stall` and the changed e2e lane cover the failed-write status
- **Done when:** the unit tests above pass; `git grep -n PasteboardEmptyGuidance` finds nothing in `stryker.config.mjs` / `quality/gates.json`; `pnpm test:e2e:changed:quiet` green; the PR body says whether a cheap rule would stop "test build differs from prod"
- **Hard nos:** no edits to `src/photo/**`, `src/editor/importPhotos.ts`, `src/project/session/projectSession.ts`, `src/**/photoRootSession.ts`, `uikit/**`, eslint/knip/package/tsconfig; no other mutation excludes removed; no `?fixture=painter` changes
