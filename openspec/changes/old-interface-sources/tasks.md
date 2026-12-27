## Implementation

- [ ] 1. Cut the relink barrel: `usePaper`, `PhotoPanel` and `projectSession` import the relink store / hatch / test API directly; the barrel and the old dialog go.
- [ ] 2. Delete every `src/` file outside the closure of the real entries (old screens in `src/editor`, `src/ui`, the old site viewer, old pagers in `src/render`) with its unit tests; move `src/ui` files Polka still uses.
- [ ] 3. Shrink the lists that named old files: knip entries/ignores, css tokens baseline, complexity baseline, stryker shards, `temporaryExcludes`, eslint/tsconfig lines.
- [ ] 4. Closure script output in the PR body shows zero unreached source files; knip, depcruise, typecheck, lint, unit, build green.

## Manual test scenarios

N/A (no interface change; the task's Browser check is N/A).
