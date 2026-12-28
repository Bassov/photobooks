## Decisions

1. Books are written as `book.json` files (schema 11) with their assets, not made through the UI: 100 books or 5000 photos through `New book…` would take minutes. The photo folders are bound the way the app binds a chosen folder: a native OPFS handle in IndexedDB `source-root-handles` and `{ sourceRootId, label }` in `book-photo-roots` (keyed by book id). The seeder fails with the store names when they are gone.
2. OPFS cannot set a file's mtime and the app matches photos by path + size + mtime: on disk every photo has one fixed mtime (the book files are byte-stable); written into OPFS, each book gets the `lastModified` its photo got there.
3. Pictures: seeded gradients with discs and bars, JPEG by `jpeg-js` (pure JS, already a dependency), PNG with node zlib, a HEIC-branded file that does not decode, a truncated JPEG. A bank of 48 pictures per kind keeps 5000 photos at ~2 s; every file differs by its EXIF date.
4. `pnpm agent` is the rig's binary (no host-command hook): `scripts/with-ratchet-base.mjs`, which `package.json` `agent` already runs, routes `agent library …` to `scripts/test-library-open.mjs`. No `package.json` change.

## Touch-set & Test Plan

| File                                                                            | Why                                            |
| ------------------------------------------------------------------------------- | ---------------------------------------------- |
| `scripts/test-library.mjs`                                                      | plans, seeded pictures, book files, disk cache |
| `scripts/test-library-open.mjs`                                                 | OPFS/IDB seeder, `openTestLibrary`, CLI        |
| `scripts/test-library-open.d.mts`                                               | types for the e2e fixture                      |
| `scripts/with-ratchet-base.mjs`                                                 | `agent library` route                          |
| `e2e/fixtures/testLibrary.ts`                                                   | spec helpers: shelf, open book, photos found   |
| `e2e/polka-test-library-{one,shelf,folder,portraits,mixed,old}.spec.ts`         | one spec per name                              |
| `e2e/polka-old-library.spec.ts`, `e2e/polka-shelf-after-library-switch.spec.ts` | the two moved specs                            |

- Tests: unit `scripts/test-library.test.mjs` (plans, determinism of every library, book files parse with `parseBook`, cache), `scripts/test-library-open.test.mjs` (seeder on an OPFS double + fake-indexeddb, CLI), `scripts/with-ratchet-base.test.mjs` (route); e2e per name.
