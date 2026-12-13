## Implementation

- [x] 1. Kit types: fix the 42 `exactOptionalPropertyTypes` errors in the 23 `uikit/src/ui/` files, types only; README last bullet. (`pnpm typecheck` 42 → 0; 28 kit e2e specs / 261 tests green unedited; 43bbd7c6)
- [x] 2. Doors: `src/polka/kit.ts` (43 lines), `src/polka/kit.css` (4 `@import`s), `src/polka/README.md`. (43bbd7c6)
- [x] 3. `scripts/check-polka-tree.mjs` (T1–T5) + test (one bad and one good sample per rule); `check:polka-tree` script; wired in `quality/gates.json` beside both `check:css-tokens` entries. (`scripts/check-polka-tree.test.mjs`; 43bbd7c6)
- [x] 4. `.dependency-cruiser.cjs`: `src-no-uikit` → the six rules of Spec §3.5. (`pnpm deps` green; 43bbd7c6)
- [x] 5. `knip.json` entry; `assert-no-uikit-in-app-bundle` marker `Polka UI kit` + test; CI step name; `vite.config.ts` `resolve.dedupe`; `docs/design.md` "How the product reads the kit". (`pnpm knip` green; app build has no kit code; 43bbd7c6)

## Manual test scenarios

N/A (prep: nothing renders the doors until `polka-ui-switch`; kit look covered by the unedited `e2e/kit-*.spec.ts`).
