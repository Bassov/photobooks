## Decisions

1. `src/main.tsx` removes `photobooks.ui.tree.v1` once (`forgetUiChoice`), holds the size at 1, loads `mountPolka`. `?ui` and `data-ui` go.
2. `src/uiTree.ts` → `src/treeChunk.ts` (`treeChunkRecovery`, `loadTreePart`, `loadTree`), same behaviour.
3. The old root chain (`oldTree*`, `App`, `ui/rootTree`, `ui/mountPhotobooks`) and its slice preload go; the screens App mounted become knip entries until `old-interface-sources`.
4. Every old spec that opens `/` goes (`gl-faces-probe` included), and `polka-ui-switch`; specs that open no tree (harness, `/site.html`, dev lab) stay.
5. `pnpm perf` runs the Polka perf twins (`polka-thumbs`, `polka-table-perf`, `polka-photos-perf`, `polka-frames-perf`, `polka-import-derivatives`). Lighthouse already audits `dist/index.html` = `/`.

## Touch-set & Test Plan

| File                                   | Why                                  |
| -------------------------------------- | ------------------------------------ |
| `src/main.tsx`                         | mount Polka                          |
| `src/treeChunk.ts`                     | moved chunk recovery                 |
| `src/forgetUiChoice.ts`                | remembered choice goes               |
| `vite.config.ts`                       | no slice preload                     |
| `scripts/vite-slice-preload.mjs`       | deleted (old tree only)              |
| `tsconfig.node.json`                   | its type stubs go                    |
| `scripts/e2e-related.test.mjs`         | read live twins, not deleted specs   |
| `knip.json`                            | old screens as entries (gate config) |
| `package.json`                         | `perf` script                        |
| `docs/design.md`                       | `?ui` paragraph                      |
| `e2e/fixtures/polkaHost.ts`            | `polkaUrl` without `ui=polka`        |
| `e2e/fixtures/openSessionEditor.ts`    | old form goes                        |
| `e2e/fixtures/openLibraryBook.ts`      | old form goes                        |
| `e2e/fixtures/printJob.ts`             | old form goes                        |
| `e2e/fixtures/siteExport.ts`           | old form goes                        |
| `e2e/fixtures/createBookViaLibrary.ts` | old form goes                        |
| `e2e/perf/perfFixture.ts`              | old welcome branch goes              |

- Also: `ui=polka` and the `data-ui` check leave every other `e2e/` file; new `e2e/polka-root.spec.ts`.
- Tests: unit `main`, `treeChunk`, `forgetUiChoice`; e2e `polka-root` R1–R3 (paint via `elementFromPoint`), then `test:e2e:changed:quiet`.
