## Proposal

Task: mutation-reinclude-small — Mutate previewAspect.ts and upgradeSessionAssets.ts again (scope / Done when SoT: `.cache/agent/task.md`).

### Scope out

- The worker-shim and `photo-root-session-mutation` excludes stay.
- No production behaviour change; no threshold, mutator exclude or new Stryker disable.

### Delta / Risk

- Tests only, plus the two exclude lines in `quality/gates.json`, `stryker.config.mjs` and `stryker.mutate.md` (the config lists the same excludes, so it must drop them too for the files to be mutated).
