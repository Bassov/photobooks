## Decisions

1. **Door** `src/polka/kitSample.ts` = `export *` of `sample/thailand.data`, `sample/photos`; named by
   check-polka-tree T1, dep-cruiser, knip. `src/` derives the origin as `new URL(BASE).origin`.
2. **Placement.** The old tree never imports `src/polka/`: source and entry live in `src/polka/sample/`;
   `projectSession.ts` gains a sample-free `openSessionOnlyBook(book, rootId, source)`.
3. **Source** `readSamplePhoto(id, width)`: CORS, no credentials, no referrer, 10 s timeout; typed failures
   `sample-offline | sample-missing | sample-timeout`. As `AssetSource` it reads `3840`.
4. **Entry** `openSampleBook()`: reads `01` at `160` (gate), builds the book, opens it.
5. **Security: saves nothing.** Refuses while a library book is open; `bookId` stays null, so autosave, leave
   copy and ids skip; no lock; assets carry no size/mtime/hash (no DerivedCache key). Reload → Start.
6. **Hook** loaded by `mountPolka` behind a literal `import.meta.env` check.

## Touch-set & Test Plan

| Path                                      | Why                                 |
| ----------------------------------------- | ----------------------------------- |
| `src/polka/kitSample.ts`                  | door                                |
| `src/polka/kitSample.test.ts`             | door = kit modules; no host literal |
| `src/polka/sample/sampleSource.ts`        | source                              |
| `src/polka/sample/sampleSource.test.ts`   | width, failures                     |
| `src/polka/sample/openSampleBook.ts`      | entry                               |
| `src/polka/sample/openSampleBook.test.ts` | shape, no writes                    |
| `src/polka/sample/sampleTestApi.ts`       | hook                                |
| `src/polka/sample/sampleTestApi.test.ts`  | hook                                |
| `src/polka/mountPolka.tsx`                | loads hook                          |
| `src/polka/mountPolka.test.tsx`           | hook                                |
| `src/polka/README.md`                     | doors                               |
| `src/editor/projectSession.ts`            | session-only book                   |
| `public/_headers`                         | one origin                          |
| `src/perf/headers.test.ts`                | one origin                          |
| `e2e/csp-connect.spec.ts`                 | CSP pin                             |
| `e2e/polka-sample-gate.spec.ts`           | S2–S4, S6                           |
| `scripts/check-polka-tree.mjs`            | gate: third door                    |
| `scripts/check-polka-tree.test.mjs`       | third door                          |
| `.dependency-cruiser.cjs`                 | gate: third door                    |
| `knip.json`                               | gate: door entry                    |
