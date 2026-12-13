## Implementation

- [x] 1. One kit build: `uikit/scripts/build.mjs`, `uikit/vite.next.config.ts`, `uikit/package.json` (`dev`, no `dev:next`), `uikit/scripts/shots.mjs` paths (bbb84920; `kit-next-tree` "the kit builds at the root, the archive under it").
- [x] 2. Forwarder `uikit/next/public/next/index.html` (bbb84920; `kit-next-tree` forwarder tests).
- [x] 3. Dev mount of the new kit in `scripts/vite-uikit-middleware.mjs` (bbb84920; `scripts/vite-uikit-middleware.test.mjs`).
- [x] 4. `scripts/assert-uikit-in-dist.mjs` + test for root / archive / forwarder (bbb84920).
- [x] 5. e2e: old-kit addresses → `/uikit/archive/…` (eea48dd9, 60 files: 484 passed); scripted `/uikit/next/` → `/uikit/` (47b99260, 241 files: `e2e/kit-next` 1979 passed + 1 load flake, 3/3 on repeat).
- [x] 6. e2e by hand: `kit-next-tree` build test + bar tail + two forwarder tests; `kit-next-archive` doors (bbb84920; 5 named specs 46 passed).

## Manual test scenarios

1. `/uikit/` opens Polka (title `Polka UI kit`); `/uikit/next/#/feature/kit-sample?scenario=x` lands on `/uikit/index.html#/feature/kit-sample?scenario=x`.
2. `/uikit/#/archive` → a door opens `/uikit/archive/index.html#/demo` (old kit demo).

OK 1: `kit-next-tree` forwarder tests (agent manual-qa drives the prod editor shell only; kit-only change).
OK 2: `kit-next-archive` doors resolve to `/uikit/archive/index.html#/…`; `kit-archive` 5 tests at `/uikit/archive/`.
