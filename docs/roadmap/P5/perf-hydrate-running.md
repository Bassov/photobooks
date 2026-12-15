# perf-hydrate-running

Tag: lite
Milestone: P5
Title: Bug: /next-roadmap-item perf-hydrate-running
Status: done

## Scope

`perf` on main 73d8839 (run 49608574023) fails 3/3 in `e2e/thumb-bulk-hydrate.spec.ts` «reload then immediate filmstrip scroll while hydrate runs stays at 0 LoAF»: `expect.poll(state).toBe('running')` receives `done`. Since #1221 (e66411c) the editor is a React.lazy chunk; the restore bulk hydrate pass starts from the session restore (`startFolderRescan` → `hydrateGalleryThumbs`), not from the filmstrip, so on CI it finishes while the chunk loads, before the strip can scroll (locally it had 244 / 400 thumbs stored by then).

- [x] Test seam: `?holdBulkHydrate` (dev / fixtures builds only) holds the restore pass before its first read; `__photobooksThumbs.releaseThumbBulkHydrateForTests()` starts it; `resetThumbCache` drops a held pass
- [x] The gate reloads with the hold, waits for the restored filmstrip, releases the pass, then polls `running` and flings; assertion and `PERF_BUDGETS` unchanged
- [x] Unit tests of the hold / release / reset seam
- **Browser check:** none (test-only seam; product order unchanged: the pass still starts at restore so tiles mount hot)
- **Done when:** `pnpm test:e2e --project=chromium --workers=1 -g 'frame-budget gates' e2e/thumb-bulk-hydrate.spec.ts` passes 3 runs in a row; `perf` green on the PR; PR body lists the cause, fix and the other specs checked
- **Hard nos:** no edits under `src/polka/**`, `uikit/**`, `scripts/check-polka-tree.mjs`, `.dependency-cruiser.cjs`, `knip.json`; never accept `done` in the poll, drop the test or raise `PERF_BUDGETS`
