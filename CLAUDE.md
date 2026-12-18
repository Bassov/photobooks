# Photobooks — Claude Code entry

@AGENTS.md

## Claude Code

- Always-on rules load from `.claude/rules/` (no frontmatter); `data-model` / `design` are path-scoped. Agents, the `/next-roadmap-item` command and skills live in `.claude/` too.
- Long commands (`check:fast`, B, `ci-wait`) run in the foreground with an explicit Bash timeout (max 60 min).
- Batch independent tool calls in one message (several Grep/Read/`git grep`/`sed -n` of different files; Edits in different files); go one at a time only when a result decides the next call.
