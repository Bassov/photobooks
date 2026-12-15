# old-tree-long-task

Tag: feature
Milestone: P5
Title: Bug: /next-roadmap-item old-tree-long-task
Status: done

## Scope

Evaluating the old UI tree chunk (`oldTree-*.js`, loaded by `src/main.tsx` with `import('./oldTree')`) is one long task of ~215–225 ms on CI: `e2e/gl-faces-probe.spec.ts:155` fails on PRs that do not touch it (#1194, #1201, #1209, 2026-12-15) with `long tasks: [{"duration":218,"scripts":["216 ms …/assets/oldTree-<hash>.js:0"]}]`. One `import()` evaluates the tree's whole static graph (react-dom, zod schemas, react-aria's locale probe, session, exifr, UI) in a single task. Owner perf rule: no long tasks from our code; heavy work is sliced and loaded in batches. Product bug: fix the code, never loosen the test or raise budgets.

- [ ] Find what the tree evaluates at load (local production build + trace / LoAF attribution)
- [ ] Split or defer it so no single task from the tree's chunks exceeds 50 ms; the tree's CSS keeps its cascade order
- [ ] Check whether the GL probe page should load the old tree at all (fix a cause in the product, not the test)
- [ ] Every caller of the moved paths keeps working; list them in the PR body
- **Browser check:** `/` boots the present tree (welcome screen) with no long task from the tree's chunks; stylesheet rules in the same order as before
- **Done when:** locally the tree's longest evaluation task is < 50 ms (before/after numbers in the PR body, same machine, 3 runs each); `e2e/gl-faces-probe.spec.ts` passes `--repeat-each 5` with unedited assertions; the e2e specs covering the tree's load pass
- **Hard nos:** no edits under `src/polka/**`, `uikit/**`, `scripts/check-polka-tree.mjs`, `src/core/**`, `src/editor/finish/**`; `vite.config.ts` only if no other way (reason in the PR); no loosened test or raised budget
