# fv2-rules-inventory

Tag: feature
Milestone: P5
Title: Bug: /next-roadmap-item fv2-rules-inventory
Status: done

Factory plan v2, item FV2-7, measuring half: "Measure before setting a budget." Deleting rules or checks is
left to later items, one PR per deletion, each with the Owner's 12-12 waiver.

## Scope

- [x] `scripts/inventory-rules.mjs` (+ unit test) lists every agent-instruction file (`AGENTS.md`, `CLAUDE.md`,
      `.claude/{rules,skills,commands,agents}/**`, `quality/*.md`, `docs/agent-loop*`, and the files they link as
      rules) with line counts and a total, and one row per rule with a `class` (`delete` | `script` | `judgement`)
      taken from `quality/rules-inventory.json`; it reports unclassified rules.
- [x] `node scripts/inventory-rules.mjs --check` fails when the rules exceed the budget in `quality/budgets.json`
      (run by hand; not a CI check, no `package.json` edit).
- [x] `scripts/inventory-checks.mjs` (+ unit test) lists the checks (workflow jobs, lint rules, `quality/gates.json`
      gates, `scripts/check-*`) with lines of code, and from ~4 weeks of `gh run list` / `gh run view --json jobs`
      the CI minutes per job and failed runs per job, PR-only failures apart from failures that also hit `main`.
      Raw numbers in `quality/checks-inventory.json`, regenerated with one command.
- [x] `quality/budgets.json`: rules lines, check lines, CI minutes per PR, each set from the measured value.
- [x] PR body: rules total vs 469/869 history, top 10 checks by minutes, checks with 0 PR-only catches in 4 weeks,
      proposed follow-up deletions (what, why, evidence), and an Expect line. Nothing is deleted here.

**Done when:** both scripts run green on main's tree and print the tables; unit tests cover parsing and the budget
check (pass at the budget, fail one line over); `pnpm typecheck`, `pnpm lint`, `pnpm knip` green.

**Hard nos:** no edit to `package.json`, `eslint.config.js`, `scripts/check-complexity*`, `.github/workflows/**`,
`quality/gates.json`, `src/**`, `uikit/**`, `e2e/**` or any rule file.

- **Browser check:** N/A (repo tooling, no UI).
