## Decisions

1. One kit build: `build.mjs` builds `vite.next.config.ts` into `<outDir>` with `emptyOutDir: true`; the untouched
   `uikit/next/public/archive/**` lands at `<outDir>/archive/`, the forwarder at `<outDir>/next/index.html`.
2. Forwarder `uikit/next/public/next/index.html`: `location.replace("../index.html" + location.search +
location.hash)` (relative target, no other input), `<noscript>` link, title `Polka UI kit`; no stylesheet/bundle.
3. Every e2e string that opens the old kit (`'/uikit/…'`, `` `/uikit/${…}` `` outside `next/`/`archive/`) moves to
   `/uikit/archive/…` (the kept old-kit specs too, not only the Spec's 9 `goto`s). Then one scripted
   `/uikit/next/` → `/uikit/` replace over `git ls-files e2e` (own commit).
4. Dev: `vite-uikit-middleware.mjs` mounts `uikit/vite.next.config.ts`, root `uikit/next`.
5. `uikit/scripts/shots.mjs` (kept, unrun): paths follow the new layout.

## Touch-set & Test Plan

| File                                     | Why                                          |
| ---------------------------------------- | -------------------------------------------- |
| `uikit/scripts/build.mjs`                | one build                                    |
| `uikit/vite.next.config.ts`              | `outDir` `dist`, `emptyOutDir: true`         |
| `uikit/package.json`                     | `dev` = new config on 5173, `dev:next` goes  |
| `uikit/next/public/next/index.html`      | forwarder                                    |
| `uikit/scripts/shots.mjs`                | paths                                        |
| `scripts/vite-uikit-middleware.mjs`      | dev mount                                    |
| `scripts/vite-uikit-middleware.test.mjs` | unit lock-in (new)                           |
| `scripts/assert-uikit-in-dist.mjs`       | new layout                                   |
| `scripts/assert-uikit-in-dist.test.mjs`  | unit lock-in                                 |
| `e2e/kit-next-tree.spec.ts`              | build test, bar test tail, 2 forwarder tests |
| `e2e/kit-next-archive.spec.ts`           | doors at `/uikit/archive/index.html`         |
| `e2e/kit-archive.spec.ts`                | archive at `/uikit/archive/`                 |

Plus the scripted address edits in `e2e/**` (decision 3).

Tests: unit `assert-uikit-in-dist.test.mjs` (root / archive / forwarder); e2e as in the table plus `kit-next-index`,
`kit-warm-chrome`.
