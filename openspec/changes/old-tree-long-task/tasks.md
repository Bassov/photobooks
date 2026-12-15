## Implementation

- [x] 1. Move the tree's static graph and `app.css` to `src/oldTreeMount.ts`; `src/main.tsx` awaits `mountOldTree()` (`src/oldTreeMount.test.ts`; `src/main.test.ts`: a failing slice reaches stale-chunk recovery)
- [x] 2. `src/oldTree.ts`: CSS-free slices deepest first, a task before each import and before the mount (`src/oldTree.test.ts`)
- [x] 3. `scripts/vite-slice-preload.mjs`: preload the slices' files in shares; fail the build on a slice that pulls CSS; wire it in `vite.config.ts` (`scripts/vite-slice-preload.test.mjs`)

## Manual test scenarios

N/A: no UI change (the welcome screen mounts as before; the e2e specs on `/` cover it).
