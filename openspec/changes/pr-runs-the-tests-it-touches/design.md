## Decisions

1. Cause: the CI scope matched only hunk-line ids / names / classes and area names; `isTypingTarget.ts` and `importPhotos.ts` hold none, and specs reach them only through the app. Fix: a reverse import graph of product files; each changed file walks up to the nearest `.tsx` a spec looks into, and the specs looking up those files are selected (`reachOf`, `scopeSpecs`).
2. Reach >200 files (`MAX_REACH`; `assetPool.ts` 314) → full suite: that reach is nearly every product spec already. Named in the log.
3. A product file no spec reaches → full suite, named; a `.ts`/`.css` file with no runtime importer is named, not run.
4. Burn-in never lowers the count or drops a spec: longest-first onto ≤1500 s machines; a spec over budget alone gets the fewest own machines that fit, repeats split near-equally (284 s spec: 10 → 5 + 5). `e2e-burn-in` becomes a matrix from `e2e-burn-in-scope`; `ci-comment` merges the meta.

## Touch-set & Test Plan

| File                                  | Why                                                                    |
| ------------------------------------- | ---------------------------------------------------------------------- |
| `scripts/e2e-related.mjs`             | import graph, reach, full-suite reasons                                |
| `scripts/e2e-related.test.mjs`        | reach units, #1450 / #1452 replays                                     |
| `scripts/e2e-burn-in-select.mjs`      | machine plan, merge-meta                                               |
| `scripts/e2e-burn-in-select.test.mjs` | plan invariants, merge-meta                                            |
| `.github/workflows/integration.yml`   | gate config: burn-in matrix, merged meta; no check removed or weakened |

- Reuse: `selectRelated` (over one `indexSpecs`), `lookupsOf`, `unitFilter`.
- Tests: vitest; #1450 / #1452 replays; every target runs `count` times within budget. No e2e.
