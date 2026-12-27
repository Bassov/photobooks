## Decisions

1. A spec is archive-only when every page it opens is under `/uikit/archive/` (no `/uikit/#…`, no product route); `kit-next-archive` and `kit-next-tree` also open the new kit, so they stay.
2. Fixtures left with no importer after the deletion (`kitFolderPicker`, `switchGeometry`, `readerLanded`) go with them.
3. `uikit/scripts/shots.mjs` read the old kit's page lists from the copied sources; it now takes explicit page ids (no `all`).
4. `scripts/e2e-related.test.mjs` read `e2e/kit-pdf-export.spec.ts` from disk as a sample; it now carries an inline spec text.

## Touch-set & Test Plan

| File                                                                                                | Why                                                                                    |
| --------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------- |
| `e2e/fixtures/kit-archive-src/**`                                                                   | deleted (copied old-kit sources)                                                       |
| `e2e/kit-*.spec.ts` (52 archive-only specs)                                                         | deleted; table in the PR body                                                          |
| `e2e/fixtures/kitFolderPicker.ts`, `e2e/fixtures/switchGeometry.ts`, `e2e/fixtures/readerLanded.ts` | deleted, no importer left                                                              |
| `e2e/kit-archive.spec.ts`                                                                           | the one archive spec: `#/archive` link, archive draws, pages switch, no console errors |
| `eslint.config.js`, `knip.json`, `tsconfig.e2e.json`, `.prettierignore`                             | gate config: only the lines naming `kit-archive-src` go                                |
| `uikit/scripts/shots.mjs`                                                                           | no read of the deleted page lists                                                      |
| `scripts/e2e-related.test.mjs`                                                                      | inline sample spec instead of a deleted file                                           |

- Reuse: `e2e/fixtures/coverage` test fixture.
- Tests: `e2e/kit-archive.spec.ts`; `scripts/kit-archive.test.mjs` (checksums) unchanged and green.
