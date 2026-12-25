## Implementation

- [x] 1. `src/main.tsx` mounts Polka; `src/treeChunk.ts`, `src/forgetUiChoice.ts`; the old root chain and the slice preload go; unit tests `src/main.test.ts`, `src/treeChunk.test.ts`, `src/forgetUiChoice.test.ts` (4818e3cf).
- [x] 2. knip / depcruise / vite config follow; `docs/design.md` paragraph (4818e3cf; `pnpm check:fast` knip + deps green).
- [x] 3. Old-only e2e specs and `polka-ui-switch` deleted; new `e2e/polka-root.spec.ts` (R1–R3 + the moved Polka tests).
- [x] 4. Fixtures lose their old forms; `ui=polka` leaves every spec, helper and script; `e2e/polka-hosts.spec.ts` runs on the plain fixtures (4818e3cf).
- [x] 5. `pnpm perf` on the Polka twins: `e2e/polka-thumbs.spec.ts`, `e2e/polka-table-perf.spec.ts`, `e2e/polka-photos-perf.spec.ts`, `e2e/polka-frames-perf.spec.ts`, `e2e/polka-import-derivatives.spec.ts` (4818e3cf).

## Manual test scenarios

1. Fresh profile, `/`: Polka's Start.
2. `/?ui=old`: the same Start.
3. A profile with `localStorage['photobooks.ui.tree.v1'] = 'old'`, `/` and `/?ui=old`: Polka, and the key is gone.

Results (production build, `pnpm build` + `vite preview`, headless Chromium 1440×900):

- 1 OK: `/` paints Start in 831 ms. The window centre hits `main.po-root[data-surface=welcome]`, the key is null, there is no `data-ui`, there are no old nodes and no page errors.
- 2 OK: `/?ui=old` paints the same Start in 725 ms, with the same checks.
- 3 OK: with the key set to `old`, `/` paints Start and the key is null. The key is set to `old` again, and then `/?ui=old` paints Start and the key is null. No page errors.
- Dev server only: problem, not this change. `pnpm agent manual-qa` and a dev-server probe fail at Start with `Invalid hook call` (two Reacts). `scripts/vite-uikit-middleware.mjs` sends the root app's `/uikit/src/*` imports to the kit's own server and its own React. This change leaves that path alone. See the PR Follow-ups.
