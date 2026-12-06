## Proposal

Roadmap: `docs/roadmap/P5/local-ratchet-merge-base.md` (scope / Done when / Browser / Perf SoT).

### Scope out

- No rig change: `ts-agent-rig` keeps its origin/main-tip default; the photobooks wrapper is the local fix (Sunset in the item).
- CI unchanged: the rig's `pr-policy.yml` already diffs against the merge-base.

### Delta / Risk

- Wrapping `agent` also sets the env for `preflight`, `stamp-green` and `finish`; only pr-policy reads `GATE_RATCHET_BASE`, so other commands are unaffected.
