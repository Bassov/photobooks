## Proposal

Task: old-kit-archive-slim — The old kit archive: keep the build, drop its sources and specs (scope / Done when / Browser: `.cache/agent/task.md`). skip_specs: true (no `src/` behaviour changes).

### Scope out

- `uikit/public/archive/**`, its checksums, `scripts/assert-uikit-in-dist.mjs`, `uikit/src/kit/ArchivePage.tsx`: unchanged.
- `kit-next-archive` / `kit-next-tree` specs stay: they test the new kit's `#/archive` page and build, not only the archive.

### Delta / Risk

- 52 archive-only specs and 3 fixtures only they use go; `kit-archive.spec.ts` gains the `#/archive` link → archive draws, pages switch, no console errors.
