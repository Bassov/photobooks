## Proposal

Scope and acceptance: `.cache/agent/task.md`.

### Scope out

- Local `pnpm stryker:diff` stays unnarrowed (`package.json` is another lane): Follow-up.
- No rig change. The 20-PR median is the orchestrator's, after merge.
- No Owner-approval line; a pr-policy ask goes to Follow-ups.

### Delta / Risk

- Day-only survivors no longer fail a PR; only the daily finding shows them.
- Security: `stryker-full` gets `issues: write` only; no PR input reaches its shell.
