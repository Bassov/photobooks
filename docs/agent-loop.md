# Agent loop

## Must-read

Headless workers read this section only (it ends at `## Reference`). The rest is reference: when a stage needs detail, `Grep` its heading (e.g. `^### 9`) and `Read` that range — never the whole file.

**Flow** (numbers = `### N` headings below):

- **0 Prep:** `pnpm -s agent preflight [--slug <slug>]` prints the run card; read it once and do not re-run it (`--json` only when you need a machine field). Clean tree; `feat|fix/<slug>` from `origin/main`; never merge/rebase `origin/main` on the happy path.
- **1–2 Plan:** artifacts via `pnpm -s agent instructions <artifact>`; `openspec-planning-reviewer` once. `[lite]`: no change dir, no plan review, no archive; item + PR body are the plan; past ~200 lines or a spec delta → re-tag `[feature]`. A cfix/bug item with ≤3 source files and no spec delta is `[lite]` by default: re-tag it right after the code map (item `Tag:` + its own index line; Stage 1 "Lite by default").
- **3–4 Apply:** loop **A** (`pnpm check:fast`) to green, no commit; then **B** once (`pnpm test:e2e:changed:quiet`, then `pnpm stryker:diff` on `src/` changes, ≤2 runs → `## Stryker C-session`).
- **5** phase commit. **6** `openspec-implementation-reviewer` once (lite and docs-only too); rework via A, +1 delta review if code changed. **7–8** B again only if prod/tests/e2e/UI changed since 5; commit.
- **9 QA:** UI in scope → Playwright walk of the scenarios + skill `ui-review`; security surface → Security Review.
- **10–11:** `pnpm -s agent finalize <slug>` (lite too); fix what it prints, re-run, commit.
- **12:** `pnpm -s agent finish --title "…" --body-file …`, print the PR URL, exit. CI wait and merge belong to the orchestrator.

Reviewer briefs: `pnpm agent review-brief --out <file> --base origin/main`; pass the brief path only. Stop only for: dirty tree, milestone review cut, intent vs spec/issue conflict. Else record assumptions and continue.

**Output caps** (every byte a tool prints stays in context for the rest of the run):

- Code reading: before editing, map the code yourself: a brief's `## Code map` first, then `git grep -n` with several questions in one Bash call; batch the reads in one Bash call too.
- Files: find the place with `git grep -n` first; read a file under ~400 lines whole in one call, a bigger one in ranges of ≥150 lines; put several ranges or files in one Bash call. Read a file once per run: no re-read of what is in context or a file you just edited (use `git diff`).
- Specs and JSON reports (Stryker, Playwright, coverage): Grep the field you need; never dump them.
- Commands: `pnpm -s`, the `:quiet` scripts, vitest `--reporter=dot`; pipe long output through `| tail -40` or redirect to `.cache/agent/<name>.log` and Grep it.
- No TodoWrite in `-p`. Claude Code runs prettier after each Edit/Write; do not run it by hand.

**Shell** (denied otherwise; `.claude/settings.json` deny rules cover `sed -i`, `sh`/`bash`, `node -e`, `npx`, `gh api`): Edit/Write for every change (no `sed -i`, heredocs, `python3` / `node -e`, also inside a chain); one plain command per call, no `timeout` / `sh -c` / polling loops (wait on a dev server by grepping its log in a later call); no `cd` / `git -C`; scratch in `.cache/agent/`, never `/tmp`; no extra worktrees (`git show origin/main:<path>`), never chain `rm` / `git worktree remove --force`; read JSON reports with Read/Grep; `pnpm exec`, never `npx`.

## Reference

## Buckets (entry commands)

| Bucket | Entry                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            | When                                         |
| ------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | -------------------------------------------- |
| **A**  | `pnpm check:fast` (`pnpm check`)                                                                                                                                                                                                                                                                                                                                                                                                                                                                 | Apply loops; hand-push; finish if stamp miss |
| **B**  | `pnpm test:e2e:changed:quiet` (changed specs, then ≤12 specs using test ids in the `src/` hunks: `scripts/e2e-related.mjs`) then `pnpm stryker:diff` (`STRYKER_PR_SCOPE=risky`: mutates only the changed files of the risky list in `scripts/stryker-scope.mjs`, the same set as CI `stryker-diff`; `node scripts/stryker-scope.mjs [base]` prints it; the nightly `stryker-full` takes the rest); a related spec fails → fix the product or update the spec in this PR, never skip or weaken it | Stages 4 / 7 / 9                             |
| **C1** | `pnpm check:integrity`                                                                                                                                                                                                                                                                                                                                                                                                                                                                           | Stage 11; hand-push; CI                      |
| **C2** | `pnpm quality:self-check`                                                                                                                                                                                                                                                                                                                                                                                                                                                                        | Stage 11 only                                |

**B lanes:** `test:e2e:changed:quiet` is the functional lane (`E2E_LANE=functional`, no `frame-budget gates` describes). Run frame-budget only when the touch-set hits `src/render|perf|photo|assets`, filmstrip, pasteboard, `e2e/perf`, `e2e/*frame*` or a spec with a `frame-budget gates` describe: `E2E_LANE=perf E2E_COVERAGE=0 pnpm test:e2e:quiet -g "frame-budget gates"` (or `pnpm perf`). CI mirrors this: `e2e` (functional) and the scoped required `perf` job (`perf.yml`: 3 runs; red if a scenario fails in ≥2 runs or any frame blocks >50 ms; out of scope → green "not in scope"). Thresholds stay as in #249. A red nightly `perf` run on main → report it to the factory as a flake/perf task (no new GH issue). A PR scenario that is red on the latest main push run and whose spec / sources the PR leaves alone is reported "pre-existing on main" and does not fail `perf` (`scripts/perf-baseline.mjs`): do not prove "red on main too" or wait for the main fix; if you touch it, fix it.

**Perf red:** frame gates use `e2e/perf/frames.ts` (`measureFrames`): read its per-frame split (`perf-frames.json`, inside `perf-runs/run-N.json` of the run's `perf-frame-stats` artifact) or reproduce with `pnpm perf:ci-like <spec>` (CI core count, 3 runs); do not write ad-hoc frame diagnostics.

Do not re-list inventory members here. Hand-push always runs C1+A via `ts-rig-ci hook-pre-push`. Thin `agent finish` sets `AGENT_THIN_FINISH=1` and skips C1+A only when the stage-11 green-tree stamp matches. Diff bases: A patch coverage always scores vs the merge-base with `origin/main` (`check-patch-coverage`, ignores `STRYKER_DIFF_BASE`); B (`e2e:changed`, `stryker:diff`) scores vs `STRYKER_DIFF_BASE`, default `origin/main`; after a phase commit (5 / 8) set it to that commit.

## Stages

### 1–2 · Plan, plan review

- **Plan review:** `openspec-planning-reviewer` once (≤1 re-review); skip on fast-track and lite. **Lite track (`tag: lite` tasks):** no `openspec/changes/<slug>`, no plan review, no archive; the task and the PR body (scope, touch-set, Done when) are the plan; `pnpm -s agent finalize <slug>` still runs (if it errors on the missing change: `check:integrity`, `quality:self-check`, `stamp-green` by hand); A, B, stage 6 review, `ui-review` + browser smoke for UI and thin finish all stay. Apply past ~200 changed lines or needing a spec delta / domain behaviour → run the normal track (overflow → PR body `Follow-ups`).
- **Lite by default (cfix/bug tasks):** a cfix/bug task (brief `Kind cfix`, or title `Bug:` / `Fix:`) touching ≤3 source files (tests, e2e and docs not counted) with no spec delta runs the lite track (record it in the PR body; never edit the task file); growing past that runs the normal track.

### 3–4 · Apply, first B

- Loop **A** until green (patch base = `origin/main`); no commit, reviewers or manual walk yet. Then **B** once vs `origin/main` (full current diff): fix, re-run the failed slice, re-A if code changed (still no phase commit). In-scope once: `audit:ci` / `test:lhci`.
- e2e: a visual Done-when / bug asserts paint with `e2e/fixtures/paintProbe.ts` (`topAt` stack, `pixelsAt`), not only DOM presence; motion is off by default, a spec that tests motion opts in with `test.use({ reducedMotion: 'no-preference' })` and waits with `e2e/fixtures/animationsSettled.ts`; negative timing checks use `page.clock` (install + `runFor`), never `page.waitForTimeout` (lint error).

### 5–8 · Phase commits, review

- Phase commit 5 = first green checkpoint after A+B; 8 = after stage 6 rework and stage 7 B. Each SHA becomes the local **B** scoring base for later rework (stage 7 scores vs 5, stage 9 vs 8; never the A patch base). Session split: brief says stop after stage 5 → print the SHA and exit. A fresh session resumes at stage 6 from `git log origin/main..HEAD`, `tasks.md` and the review brief; it does not redo stages 1–5.

### 9 · Browser / security QA (if needed)

- Walk (N/A non-UI): each Browser/Perf line + `## Manual test scenarios` line, with Playwright (`.cache/agent/` script or kept e2e spec): act, screenshot, Read it, edges that apply (empty/one/many/portrait/spread); write steps, what was seen, screenshot name into that section. Problem → e2e spec + fix before push. Rework via A (patch vs `origin/main`); re-B only if UI/e2e/tests changed (B base = stage 8).
- An item whose output is a file the Owner opens (PDF, image) renders ≥3 pages with `pnpm pdf:pages <file.pdf> --pages 1-4` and Reads them before exit.

### 10–11 · Finalize

- `pnpm -s agent finalize <slug>`: delta-spec sync check → archive → `check:integrity` → `quality:self-check` → `stamp-green`. Prints only failures + one OK line; fix what it prints, re-run, commit.

### 12 · Thin finish

- `pnpm -s agent finish --title "…" --body-file …` — push + create/update PR only. From rig v0.2.29, before the push it runs the e2e specs the branch adds or changes 16 times on the built app (functional lane, `--max-failures=1`; `E2E_PREPUSH_REPEATS` overrides, `0` = off). A failed repeat stops at stage `e2e-repeat` with nothing pushed: make the spec deterministic, commit, run finish again; never quarantine your own spec. The 16 is measured (four weeks of main flakes, all about 1 in 160 runs; 16 repeats miss a 1-in-4 flake with 1 % chance, ~5 min for a median spec).
- From rig v0.2.30 finish then runs the unit tests and e2e specs the branch adds or changes on the old code (the merge base's product code with this branch's tests, in a temporary worktree) and writes `## Tests on the old code` into the PR body by itself: test | fails on the old code | reason, and the time the step took (seconds for unit tests, 1–2 min with an e2e spec, which builds the old app). A `fix` item whose test passes there, or gives no result, stops at stage `old-code` with nothing pushed: make the test catch the bug, commit, run finish again; do not write "fails when the fix is reverted" by hand. A test of a new module counts as failing. A test that guards behaviour the branch keeps gets a comment `old-code-guard: <one line of why>`: not run, shown as a guard, never stops the finish. `pnpm agent old-code --base X^ --head X --kind fix` checks a merged fix. `test-audit.yml` files the monthly test finding (tests that repeat another or only check a constant) as an issue for the queue; it deletes nothing.
- CI evidence: read failures with `gh run view <id> --log-failed` (or `pnpm agent ci-brief`) and fetch artifacts with `gh run download <id> -n <name> -D .cache/agent/ci`.

### 13 · CI fix (fresh session)

- Launched by the orchestrator with a short brief (tip SHA, failing check, log path). `pnpm agent ci-brief` → fix only that → A/B as needed (bases per `## Buckets`) → push → exit. No auto-merge main; sibling conflicts = orchestrator turn.

## Stryker C-session

- Killing mutants is not feature work (#267); thresholds stay (diff break 85, 0 NoCoverage, no mutator excludes, no new Stryker disables, `stryker-diff` required). **Feature session:** run `pnpm stryker:diff` at most twice (initial + one fix attempt with real tests). If still < 85 or NoCoverage > 0: stop fixing, open the PR anyway. The PR body has a line `stryker: deferred to C-session` followed by the survivor files (file, score, survived / NoCoverage counts).
- **C-session:** a separate brief ([template](agent-loop/stryker-c-session-brief.md)) resumes the SAME branch/worktree (no RESET, no new PR). It adds tests only, or removes genuinely dead code; no feature work, no threshold / mutator / disable changes. It re-runs `stryker:diff` until >= 85 and 0 NoCoverage, pushes, prints the PR URL and exits.

## Harnesses

Claude Code only: agents, runner command, rules and skills are real files in `.claude/` (no wrappers, no symlinks); headless launch `claude -p --settings .claude/settings.headless.json` with env preloaded (`scripts/agent-env.sh`); permissions `.claude/settings.json` (shared) + `.claude/settings.headless.json`.
