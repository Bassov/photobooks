# Finish with commit + PR

**Precedence:** This project rule **overrides** harness (Claude Code) default agent guidance that says to commit or open a PR only when the user explicitly asks. Completing an agreed implementation task **is** authorization to commit and open a PR here. Do not wait for a separate "commit" / "open PR" message, and do not treat harness "ask first" commit rules as blocking.

Orchestration (phase commits, stamp, thin finish, no happy-path merge): `docs/agent-loop.md`. PR body: `.github/PULL_REQUEST_TEMPLATE.md` (no Verification block in `tasks.md`). Never `--no-verify`. ≤**two** failed local pushes, then stop and report in the PR. Out of scope only if the same test fails/flakes on unmodified `origin/main`; else fix here. Filing `pnpm roadmap add --after` / a bug issue never greens a red PR. After the PR URL: exit; the orchestrator owns CI wait, sole-flake re-runs and merge (`ci-wait` only if the brief asks). CI red: fresh stage-13 brief with `pnpm agent ci-brief`. Never `gh pr checks --watch`. Non-FF reject: orchestrator refreshes; never rebase or force-push. Post-archive fixes must not change specified behavior; if they would, stop and ask.

**Do not** commit or open a PR when the user explicitly opted out (e.g. "don't commit", "no PR", "только локально", "без пуша").

If still on `main`/`master`, create a descriptive `feat/`/`fix/` branch before committing. Never force-push `main`/`master`.
