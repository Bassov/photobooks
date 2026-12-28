## Implementation

- [x] 1. Library generator: six plans, seeded pictures, book files, disk cache (`scripts/test-library.mjs`; `scripts/test-library.test.mjs`).
- [x] 2. Seeder and command: OPFS + IndexedDB, `openTestLibrary`, `pnpm agent library <name>` (`scripts/test-library-open.mjs`, `scripts/with-ratchet-base.mjs`; their tests).
- [x] 3. One e2e spec per name (`e2e/polka-test-library-*.spec.ts`, fixture `e2e/fixtures/testLibrary.ts`).
- [x] 4. Two specs moved to the test library: `e2e/polka-old-library.spec.ts` (`old`), `e2e/polka-shelf-after-library-switch.spec.ts` (`one`).

## Manual test scenarios

1. `pnpm agent library shelf`: Polka opens on 100 books; scroll the shelf to the end and back; open a book.
2. `pnpm agent library folder`: open the book of 5000 photos; scroll the tray to the end and back.
