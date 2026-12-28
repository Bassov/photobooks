## Implementation

- [x] 1. Library generator: six plans, seeded pictures, book files, disk cache (`scripts/test-library.mjs`; `scripts/test-library.test.mjs`).
- [x] 2. Seeder and command: OPFS + IndexedDB, `openTestLibrary`, `pnpm agent library <name>` (`scripts/test-library-open.mjs`, `scripts/with-ratchet-base.mjs`; `scripts/test-library-open.test.mjs`, `scripts/with-ratchet-base.test.mjs`).
- [x] 3. One e2e spec per name (`e2e/polka-test-library-one.spec.ts` and its five siblings, fixture `e2e/fixtures/testLibrary.ts`; commit 2baf7835).
- [x] 4. Two specs moved to the test library: `e2e/polka-old-library.spec.ts` (`old`), `e2e/polka-shelf-after-library-switch.spec.ts` (`one`); commit 2baf7835.

## Manual test scenarios

1. `pnpm agent library shelf --url <preview>`: Polka opens on 100 books in 2.5–3.1 s; the shelf (`.po-books-scroll`, 5200 px) wheel-scrolled down and back at 4× CPU: p50 17 ms, p95 33 ms, one long frame (~400 ms). Every cover is blank (the generated cover sets a photo but no photo design).
2. `pnpm agent library folder --url <preview>`: the shelf in 5.8–7.9 s; the book opens to its tray in 9.5 s, `2 of 5000 placed`, `5000 low-res`, no `missing`; all 5000 tiles mounted; tray wheel-scrolled at 4× CPU: p95 517 ms, 37 frames over 50 ms, longest frame 607 ms.
3. Dev server (`pnpm exec vite`): Polka does not start (two copies of React: `Invalid hook call` in `useFolderDrop`), so the command's default URL fails until #1488 lands.
