## Implementation

- [x] 1. `src/polka/kitMasters.ts` (6 lines) + `kitMasters.test.ts` (`kitMasters.test.ts` green)
- [x] 2. `scripts/check-polka-tree.mjs`: `KIT_MASTERS_TS`, `MASTERS_MODULES`, Masters T6 allow list + header lines
      (`pnpm check:polka-tree` OK)
- [x] 3. `scripts/check-polka-tree.test.mjs`: new Masters cases; the door in the shared fixtures (45/45 green)
- [x] 4. `.dependency-cruiser.cjs`, `knip.json`, `src/polka/README.md` (`pnpm deps`, `pnpm knip` green)

## Manual test scenarios

N/A (no UI; nothing imports the door yet).
