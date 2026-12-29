## Proposal

Task: code-scout-goes — The code-scout agent goes: measured, it changes nothing (scope / Done when SoT: `.cache/agent/task.md`).

### Scope out

- `quality/gates.json` lists `.claude/agents/code-scout.md`; gates.json is off limits here (open PR #1547 edits it) and removing a gates entry needs an approval this PR does not write. The file, its gates entry and its `quality/rules-inventory.json` default stay; a PR Follow-up removes all three after #1547.
- Dated research notes (`docs/research/factory-research-2026-12-17*`) are records, like changelogs: they stay.
- Plan and code reviews: unchanged.

### Delta / Risk

- `docs/agent-loop.md` "Code reading": map the code yourself with `git grep -n`; same line count, fewer characters; rule id unchanged.
