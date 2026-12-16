## Proposal

Roadmap: `docs/roadmap/P5/fv2-rules-inventory.md` (scope / Done when SoT).

### Scope out

- Deleting any rule or check (later items, each with the Owner's waiver).
- A CI job or `package.json` script for the budget check.

### Delta / Risk

- Rules are 929 lines, over the spec's 500: `budgets.json` keeps 500 as `target` and the measured value as the `--check` ceiling, so main stays green and growth stops.
- Repo tooling only; no spec delta.
