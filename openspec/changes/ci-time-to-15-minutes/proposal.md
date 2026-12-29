## Proposal

Task: `.cache/agent/task.md` (scope and acceptance).

### Scope out

- `integration.yml`, `scripts/e2e-*.mjs`, Stryker files, `package.json` / lockfile: tsgo and Oxlint are measured only.
- Paid runners: no adoption, price only.

### Delta / Risk

- `checks` becomes an aggregate over `fast`, `unit`, `build`; any part not `success` turns it red.
- A test moved to `node` could pass for another reason: the split is measured per file.
