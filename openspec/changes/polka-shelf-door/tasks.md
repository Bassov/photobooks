## Implementation

- [x] 1. `src/shelf/kit.ts` (6 lines), `src/shelf/kit.css`, `src/polka/kitShelf.ts` (empty), `src/shelf/kit.test.ts` (resolves 6 modules, exact re-exports).
- [x] 2. `scripts/check-polka-tree.mjs`: second tree (T1, T2), shelf-tree import refusal, two module + closed doors; tests in `check-polka-tree.test.mjs` `describe('the shelf tree src/shelf/')`.
- [x] 3. `.dependency-cruiser.cjs` door rules + `shelf-own-tree` (a probe `src/shelf` file importing `src/polka/kit` failed `pnpm deps`); `knip.json` entries; `src/polka/README.md` line.

## Manual test scenarios

N/A: no UI (nothing imports the doors yet).
