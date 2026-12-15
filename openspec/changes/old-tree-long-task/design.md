## Decisions

1. **Slices by dynamic import.** `src/oldTree.ts` imports CSS-free parts of the tree deepest first (react-dom, exifr, core schemas, session, react-aria, a first `cn` merge), a macrotask before each import (a preloaded module evaluates in the task that asks for it), then `import('./oldTreeMount')`.
2. **CSS in one chunk.** `src/oldTreeMount.ts` keeps the old static graph with `app.css`: the stylesheet is byte-identical to `main`.
3. **Preload in shares.** `scripts/vite-slice-preload.mjs` (`modulePreload.resolveDependencies`): the host's import and its first slices preload all slice files, 12 links each (52 at once was a 54 ms task at 4×); one round trip per slice cost +660 ms at 40 ms RTT. Its build hook fails when a slice pulls CSS.
4. **Security:** the links are same-origin hashed assets; no CSP change (`csp-connect` e2e).
5. The GL probe loads `/`, the product's default tree, on purpose.

## Touch-set & Test Plan

| Path                                    | Change                                         | Test                                  |
| --------------------------------------- | ---------------------------------------------- | ------------------------------------- |
| `src/oldTree.ts`                        | slices, a task before each                     | `src/oldTree.test.ts`                 |
| `src/oldTreeMount.ts`                   | old `oldTree.ts` body                          | `src/oldTreeMount.test.ts`            |
| `src/main.tsx`                          | awaits `mountOldTree()` (stale-chunk recovery) | `src/main.test.ts`                    |
| `src/main.test.ts`                      | a failing slice reaches recovery               | —                                     |
| `scripts/vite-slice-preload.mjs`        | preload shares, CSS guard (+ `.d.mts`)         | `scripts/vite-slice-preload.test.mjs` |
| `scripts/vite-slice-preload.d.mts`      | types                                          | —                                     |
| `src/oldTree.test.ts`                   | new                                            | —                                     |
| `src/oldTreeMount.test.ts`              | new                                            | —                                     |
| `scripts/vite-slice-preload.test.mjs`   | new                                            | —                                     |
| `vite.config.ts`                        | plugin + preload hook                          | build, e2e                            |
| `docs/roadmap.md`                       | index line                                     | roadmap check                         |
| `docs/roadmap/P5/old-tree-long-task.md` | item                                           | roadmap check                         |

e2e: `gl-faces-probe` ×5, `polka-ui-switch`, `stale-chunk`, `library-screens`, `csp-connect`.
