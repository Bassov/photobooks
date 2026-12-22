# must-walk

Tag: lite
Milestone: P5
Title: Bug: /next-roadmap-item must-walk
Status: done

Process item P-20261222-2316-1: the worker's pre-push implementation reviewer walks every Must / Done-when clause of the brief and its Spec, naming the test `file:line` that asserts each one, so half-tested Musts are caught before the push (feature first pass 0.25, RESUME/STOP 0.49 in 7 d; PR reviews 1337, 1308, 1304, 1310, 1301, 1356).

## Scope

- [ ] `.claude/agents/openspec-implementation-reviewer.md` only: replace check 3's "matches success criteria" line and 3a with one "Must walk" check (read brief + Spec, split into clauses, name the asserting test line on the user-visible result — paint/rect for visual clauses, a measured number for numeric ones; missing or DOM-only → high; number Done-when without a measured value in `.cache/agent/pr-body.md` → high).
- [ ] Spot-checks: a diff that changes what a shared host or component renders by default is cause enough for `pnpm test:quiet`.
- [ ] Output: the clause → line table first in Findings.
- **Browser check:** none (agent prompt only).

## Done when

- (a) The agent file is no longer than on main (`wc -l`); old check-3 sentence and 3a removed.
- (b) The updated reviewer returns `fix` on PR #1337 (E2 "numbers on its spreads") and #1308 (X1 M1 rect/type parity); outputs recorded in the PR body.
- (c) `pnpm roadmap check` green.
