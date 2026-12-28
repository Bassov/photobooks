## Proposal

Task: test-library-one-command — One command opens a test library: 1 and 100 books, 5000 photos, portraits, an old version (scope / Done when / Browser / Perf SoT: `.cache/agent/task.md`; name and Done when go to the PR body).

### Scope out

- No product code change: a bug a library shows is a finding in the PR body.
- No rig change: `pnpm agent library` is routed to a product script by `scripts/with-ratchet-base.mjs`.
- Real HEIC pixels (Chromium cannot decode them): `mixed` carries a HEIC-branded file that does not decode.

### Delta / Risk

- The seeder writes the app's IndexedDB photo-folder records directly (store names of `src/project/session/idb.ts`); a rename there breaks the seeder, caught by the per-name e2e specs.
