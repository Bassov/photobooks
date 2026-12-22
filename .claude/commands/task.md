---
description: Run the ONE task in .cache/agent/task.md end to end (unattended)
argument-hint: '<slug>'
---

Slug: `$ARGUMENTS`.

# Task (unattended)

Run the ONE task in `.cache/agent/task.md` end to end (the factory writes it; without the factory: `AGENTS.md` "Docs"). `pnpm -s agent preflight --slug <slug>`, never without `--slug`. This message authorizes plan → apply → manual → archive → PR (CI fix only in a CI-fix brief). Never edit the task file's Scope or Done when, never commit it.

**Read first, and only:** [`docs/agent-loop.md`](../../docs/agent-loop.md) `## Must-read` (Read lines 1–28): flow, stop rules, output caps, shell rules. Open other loop headings by range on demand. Do not re-read this command, `AGENTS.md`, always-on rules, the task after preflight, `openspec/config.yaml` or `.claude/agents`: rules and templates come from the run card or `pnpm -s agent instructions <artifact>`. Finish precedence: `.claude/rules/git-finish.md`. Ignore `openspec/changes/archive/**`.

Work that does not fit this task (oversize, deferred blocking findings, out-of-scope failures) goes to a `Follow-ups` section of the PR body; add no task files or task lists to the repo. Security-tagged: Security Review before archive. Gate-config edits: listed in the touch-set. New/changed deps: `pnpm audit:ci` + Security Review.

Final reply in Russian: task, PR URL, required-check status, reviewer verdicts, skipped survivors, assumptions.
