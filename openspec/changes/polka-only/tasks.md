## Implementation

- [x] 1. `src/main.tsx` mounts Polka; `src/treeChunk.ts`, `src/forgetUiChoice.ts`; the old root chain and the slice preload go; unit tests.
- [x] 2. knip / depcruise / vite config follow; `docs/design.md` paragraph.
- [x] 3. Old-only e2e specs and `polka-ui-switch` deleted; new `e2e/polka-root.spec.ts` (R1–R3 + the moved Polka tests).
- [x] 4. Fixtures lose their old forms; `ui=polka` leaves every spec, helper and script.
- [x] 5. `pnpm perf` on the Polka twins.

## Manual test scenarios

1. Fresh profile, `/`: Polka's Start.
2. `/?ui=old`: the same Start.
3. A profile with `localStorage['photobooks.ui.tree.v1'] = 'old'`, `/` and `/?ui=old`: Polka, and the key is gone.
