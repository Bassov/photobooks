## Implementation

- [x] 1. Import graph + reach in the CI scope (`importersOf`, `reachOf`, `indexSpecs`, `scopeSpecs` reach) — `scripts/e2e-related.test.mjs` `importersOf` / `reachOf` / `scopeSpecs reach`.
- [x] 2. Full suite named for a wide or unreached product file; idle files named — `scripts/e2e-related.test.mjs` `main --scope` "product code no spec reaches…" / "names a file with no runtime importer…".
- [x] 3. Replays of #1450 and #1452 select `polka-master-section.spec.ts` and `polka-tray.spec.ts` — `main --scope replays of PRs that broke main`.
- [x] 4. Burn-in plan over machines at the full count + merge-meta — `scripts/e2e-burn-in-select.test.mjs` `planBurnIn` / `merge-meta`.
- [x] 5. `integration.yml`: `e2e-burn-in-scope` → `e2e-burn-in` matrix → `ci-comment` merged meta — commit a978ac5a.

## Manual test scenarios

N/A (CI only; no UI).
