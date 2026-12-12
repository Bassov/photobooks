## Implementation

- [ ] 1. One kit build: `uikit/scripts/build.mjs`, `uikit/vite.next.config.ts`, `uikit/package.json` (`dev`, no `dev:next`), `uikit/scripts/shots.mjs` paths.
- [ ] 2. Forwarder `uikit/next/public/next/index.html`.
- [ ] 3. Dev mount of the new kit in `scripts/vite-uikit-middleware.mjs`.
- [ ] 4. `scripts/assert-uikit-in-dist.mjs` + test for root / archive / forwarder.
- [ ] 5. e2e: old-kit addresses → `/uikit/archive/…`; scripted `/uikit/next/` → `/uikit/` (own commit).
- [ ] 6. e2e by hand: `kit-next-tree` build test + bar tail + two forwarder tests; `kit-next-archive` doors.

## Manual test scenarios

1. `/uikit/` opens Polka (title `Polka UI kit`); `/uikit/next/#/feature/kit-sample?scenario=x` lands on `/uikit/index.html#/feature/kit-sample?scenario=x`.
2. `/uikit/#/archive` → a door opens `/uikit/archive/index.html#/demo` (old kit demo).
