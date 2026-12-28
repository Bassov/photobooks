# Which checks find something, and what each costs

Study for roadmap item `checks-without-findings` (list to judge: #1297). Nothing is changed or removed; the Owner decides every removal.
Period: runs created 2026-10-01..2026-12-26 (the first run is from 13 Oct), all 11 workflows, 35,476 runs [C1]. Read-only: `gh run list`, `gh run view` (jobs, `--log-failed`); no artifacts, traces or profiles.

Terms. **Job min**: runner minutes (sum of job `completedAt − startedAt`, queue time not counted), the mean of an even sample of runs times the finished runs [C4, C5]. **Real**: a PR run that is red, where the same check later goes green on a newer commit of that branch [C3]. **Sole**: a real failure where no other workflow is red on the same commit, so nothing else would have caught it in CI. **False**: red, then green on the same commit (another run, or a re-run that ended green) [C2, C3]. **Open**: red with no later green (PR dropped or replaced). **Main red**: a red run on `main` (push or nightly).

## Table

| check (workflow)    | finished runs [C2] | job min [C5] | min/run | PR red | real | sole | false | open | main red | proposal                           |
| ------------------- | -----------------: | -----------: | ------: | -----: | ---: | ---: | ----: | ---: | -------: | ---------------------------------- |
| integration         |              3,063 |      231,787 |   75.67 |    389 |  351 |  269 |   145 |   37 |       59 | keep                               |
| stryker-full        |                 75 |       37,936 |  505.81 |      1 |    1 |    1 |     0 |    0 |       36 | make cheaper or remove (Owner)     |
| checks              |              3,590 |       27,404 |    7.63 |    185 |  121 |   61 |    36 |   46 |       13 | keep                               |
| perf                |              2,821 |       22,888 |    8.11 |     41 |   38 |   22 |     7 |    3 |       25 | keep, add a machine probe          |
| uikit               |              3,497 |       13,856 |    3.96 |     80 |   25 |   14 |     5 |   55 |        4 | keep                               |
| codeql [C9]         |              3,789 |        9,233 |    2.44 |      0 |    0 |    0 |     0 |    0 |        0 | keep (security, measured only)     |
| lighthouse          |              3,829 |        7,103 |    1.86 |     13 |    9 |    1 |     3 |    4 |        2 | remove or make cheaper (Owner)     |
| stryker-diff        |              2,597 |        7,025 |    2.71 |     94 |   85 |   53 |    10 |    8 |        0 | keep                               |
| pr-policy           |              2,727 |        2,063 |    0.76 |    130 |   73 |   40 |    31 |   27 |        0 | keep                               |
| gitleaks            |              3,915 |          609 |    0.16 |      8 |    8 |    7 |     8 |    0 |        0 | keep (security, measured only)     |
| dependency-review   |              2,624 |          312 |    0.12 |      0 |    0 |    0 |     1 |    0 |        0 | keep (security, measured only)     |
| ↳ e2e-flaky-resolve |   55 of 60 sampled |       ≈1,200 |    0.40 |      1 |    0 |    0 |     0 |    — |        — | make cheaper (fold into e2e-scope) |

The real/sole columns do not count CodeQL's review remarks (32 alerts in 18 PRs, see below) [C9]. `false` = re-run green [C2] + PR red with a green run on the same commit [C3]. Exception: gitleaks' 8 are false by their logs (below), not by the rule. All checks: 360,216 job min (sum of the column). `integration / e2e` alone is 70.9 of the 75.67 min/run [C5b].

## The #1297 list, one by one

- **Lighthouse.** 15 red runs (13 PR, 2 main) [C3]. In 14 of them `checks` and/or `integration` were red on the same commit too. The one sole failure (run 39153274075, `feat/gate-values-file`, 18 Oct) is the check's own config: `Unexpected token 'i', "import fs "... is not valid JSON` [C7]. The two December PR reds (`dependabot/…/fast-check-5.0.1`) were a `tsc` failure that `checks` caught as well [C7]. **0 product findings in 3,829 runs**; a build that does not load also turns `integration / e2e` red, because it loads the built app on every push.
- **stryker-full** (nightly, 15 shards, 506 job min a night). Red 37 of 75 finished runs (79 with 4 cancelled) [C2], 32 nights in a row from 20 Oct to 20 Nov and again 15–17 Dec [C2b]. Causes [C7]: 14 Oct, `Final mutation score 49.64 under breaking threshold 60`, a backlog score present from the first night, not a regression. The others (seen: 25 Oct, 10 Nov, 20 Nov, 15 Dec, 16 Dec): `There were failed tests in the initial test run` (unit tests that fail under Stryker's sandbox) or a shard `timed out`. So it found **1 real thing in 79 nights**, and a month of red went unread. Per-PR mutation is `stryker-diff`: 85 real, 53 sole.
- **e2e-flaky-resolve** (job in `integration`). 0.40 min/run, on 55 of 60 sampled runs [C5b]: ≈1,200 min over 3,063 runs. Its one red (run 41448813649) is a branch where all 7 workflows were red [C3]. `e2e-flaky`, the job it gates, was skipped in 55 of 55 sampled runs [C5b]: no quarantined spec was edited in the sample.
- **CodeQL does not find nothing.** It reports as review remarks in the PR (author github-advanced-security), not as red runs, so the real/sole columns do not count them (0 red in 3,789 runs, 230 cancelled [C2]). [C9] 32 alerts in 18 PRs since 2026-10-01: 18 Server crash, 5 DOM text reinterpreted as HTML, 2 Incomplete multi-character sanitization, 2 Bad HTML filtering regexp, and one each of Regular expression injection, Incomplete string escaping or encoding, Incomplete regular expression for hostnames, Client-side cross-site scripting, Client-side URL redirect; 6 of them in `src/site` (#469, #568); on 27 Dec one more was fixed in #1503. How many were real was not judged.
- **dependency-review.** 0 red in 2,624 runs; 1 re-run green [C2]. `checks` runs `pnpm audit:ci` on every PR as well (`.github/workflows/checks.yml` "Dependency audit").
- **gitleaks** (measured only). All 8 reds [C3] are rule `generic-api-key` on made-up keys in tests and demo data: `src/publish/credentials.test.ts`, `e2e/hosting-settings.spec.ts` (×3), `uikit/src/features/pages.tsx`, `e2e/kit-next-settings-setup.spec.ts`, `uikit/next/src/settings/demo/hosting.ts`, `src/shelf/model/shelfData.test.ts` [C7]. 8 false alarms, 0 leaks.

## perf: how much the CI machines differ

The workflow's `Build app for E2E` step (`pnpm build`, the same code on every run of a week) is a measure of machine speed. Seconds, December, perf runs that ran the lane [C4, C6]:

| December runs                | n   | min | p10 | median | p90 | max | build > 45 s |
| ---------------------------- | --- | --- | --- | ------ | --- | --- | ------------ |
| green (`Judge runs` success) | 57  | 19  | 26  | 33     | 42  | 53  | 5 (9 %)      |
| red (`Judge runs` failure)   | 30  | 24  | 34  | 48     | 54  | 61  | 17 (57 %)    |

Greens are a sample (mostly `main` push runs in the lane, plus the even sample); reds are every red run, so the two rows are not drawn the same way. The same build differs **2.8×** between machines (19 vs 53 s) and 1.6× from p10 to p90. Pairs where attempt 1 was red and a re-run of the **same commit** was green [C6]:

| run         | build s (red → green) | frame-budget step s (red → green) |
| ----------- | --------------------- | --------------------------------- |
| 51236377443 | 54 → 29 (69665e5)     | 1338 → 1045                       |
| 51253570368 | 61 → 41 (c633869)     | 1560 → 1251                       |
| 51273291929 | 50 → 45               | 1659 → 1519                       |
| 41959289493 | 24 → 15               | 817 → 655                         |
| 41603716036 | 21 → 15               | 728 → 653                         |
| 41574196117 | 20 → 20               | 699 → 680                         |

In 5 of 6 pairs the red attempt had the slower machine. 69665e5 failed on `polka-master-texts … editing the grid of a master used by 40 spreads` (runs 1, 2 of 3); c633869 failed on `kit-shelf-frames … P1 kit 100 books` (3 of 3) [C7]. Perf red on `main`: 25 [C3], 2 of them green on the same commit later. 7 perf runs went green only on a re-run [C2].

**Proposal (no budget changes).** Before the lane, time a fixed CPU workload (for example a fixed `node` hash loop pinned in the repo, so it does not grow with the code the way `pnpm build` does). Print its seconds in the job summary, and save them in the push-run `perf-verdict` next to the red list. When the lane is red and the probe is above the p90 of the last 30 green `main` runs, the verdict still fails, but it says `slow machine (probe Xs > p90 Ys)`, and the orchestrator re-runs it once on a new runner. Green needs a green lane under the same budgets on a normal-speed machine. A real regression stays red on a fast machine, so nothing is forgiven. The red list then also shows whether a regression only appears on slow machines. With December's numbers, a 45 s build cut-off would have flagged 17 of 30 reds and 5 of 57 greens.

## Proposals (Owner decides every removal)

1. **stryker-full: make cheaper or remove.** 37,936 min (10.5 % of all) for 1 real finding (a backlog score) in 79 nights. Weekly instead of nightly saves about 6/7 ≈ 32,500 min over the period. Either way, a red night should reach the roadmap: 32 red nights went unread. Roadmap item `stryker-diff-risky-files` relies on a nightly stryker-full, so decide the two together.
2. **lighthouse: remove, or run only on push to `main`.** 7,103 min, 0 product findings, 1 sole red that was its own config. On `main` only: 1,378 of its 4,017 runs [C2c], so about 1/3 of the minutes.
3. **e2e-flaky-resolve: make cheaper.** Run the `resolve` step inside `e2e-scope` (already one job per run). This saves a runner start and checkout+setup, ≈1,200 min, and keeps `e2e-flaky`'s behaviour.
4. **perf: keep**, and add the machine probe above. 22 sole real reds, the most of any check after integration/checks/stryker-diff.
5. **codeql, dependency-review, gitleaks: keep** (security and data protection, measured only). gitleaks' 8 of 8 false alarms come from made-up keys in fixtures; fixture values that do not look like keys would avoid them without a rule change.
6. **integration, checks, stryker-diff, pr-policy, uikit: keep.** 269 / 61 / 53 / 40 / 14 sole real reds. `pr-policy` also had 62 `startup_failure` runs [C2], worth an item of its own.

## Commands

Scratch dir `.cache/agent/cwf/` (not committed). The helper scripts only loop over these commands.

- **C1** for each workflow file W of `.github/workflows/` and each week a..b from 2026-10-01 to 2026-12-26 (a query is capped at 1000; no week came near it): `gh run list --workflow W --created a..b --limit 1000 --json databaseId,conclusion,createdAt,startedAt,updatedAt,event,headBranch,headSha,attempt,status,workflowName`. Rows tagged `wf=W`, concatenated into `all.json`; `jq length all.json` → 35,476.
- **C2** per check: finished, red, re-run green, cancelled, startup failures: `jq -r 'group_by(.wf)[]|[.[0].wf,(map(select(.conclusion=="success" or .conclusion=="failure"))|length),(map(select(.conclusion=="failure"))|length),(map(select(.attempt>1 and .conclusion=="success"))|length),(map(select(.conclusion=="cancelled"))|length),(map(select(.conclusion=="startup_failure"))|length)]|@tsv' all.json`. **C2b** nights: `jq -r '[.[]|select(.wf=="stryker-full.yml")]|sort_by(.createdAt)[]|"\(.createdAt[5:10]) \(.conclusion)"' all.json`. **C2c**: `jq '[.[]|select(.wf=="lighthouse.yml" and .headBranch=="main")]|length' all.json`.
- **C3** classify red runs (`fails.json`), then per check count PR red / `cls` / sole (`also==[]`) / main red:
  ```jq
  def key(a; b): "\(a)|\(b)";
  (map(select(.conclusion=="success")) | map({key: key(.wf; .headSha), value: true}) | from_entries) as $okSha
  | (map(select(.conclusion=="success")) | group_by(key(.wf; .headBranch))
     | map({key: key(.[0].wf; .[0].headBranch), value: (map(.createdAt)|max)}) | from_entries) as $okLast
  | (map(select(.conclusion=="failure")) | group_by(.headSha) | map({key: .[0].headSha, value: (map(.wf)|unique)}) | from_entries) as $failSha
  | map(select(.conclusion=="failure") | . + {main: (.headBranch=="main"),
      cls: (if $okSha[key(.wf; .headSha)] then "flake" elif ($okLast[key(.wf; .headBranch)] // "") > .createdAt then "fixed" else "open" end),
      also: ($failSha[.headSha] - [.wf])})
  ```
  `jq -r 'group_by(.wf)[]|[.[0].wf,(map(select(.main|not))|length),(map(select((.main|not) and .cls=="fixed"))|length),(map(select((.main|not) and .cls=="fixed" and (.also|length)==0))|length),(map(select((.main|not) and .cls=="flake"))|length),(map(select((.main|not) and .cls=="open"))|length),(map(select(.main))|length)]|@tsv' fails.json`; one check's list: `jq -r '.[]|select(.wf=="lighthouse.yml")|[.databaseId,.headBranch,.cls,(.also|join(","))]|@tsv' fails.json`.
- **C4** sample: finished runs of a check sorted by `databaseId`, take index ⌊i·N/k⌋ for i < k (k = 30; integration 60; stryker-full all 75); perf also 80 green `main` push runs with wall > 10 min, plus every perf run that was red or re-run. Then `gh run view <id> --json jobs,attempt,conclusion`, and for a perf re-run also `--attempt 1`.
- **C5** mean job min per run of a check: `jq -s 'map(([.jobs[]|select(.completedAt>.startedAt)|((.completedAt|fromdate)-(.startedAt|fromdate))]|add//0)/60)|add/length' <sampled views>`. Job min = mean × finished runs (C2). **C5b** per job name over the 60 integration views: `jq -s '[.[].jobs[]|{n:(.name|sub(" \\(.*";"")),c:.conclusion,s:(try ((.completedAt|fromdate)-(.startedAt|fromdate)) catch 0)}]|group_by(.n)[]|[.[0].n,length,(map(.s)|add/3600),(map(.c)|group_by(.)|map("\(.[0]):\(length)"))]'` (`add/3600` = min per run, because there are 60 runs).
- **C6** perf steps: `jq -r '.jobs[]|select(.name=="perf")|[([.steps[]|select(.name=="Build app for E2E" and .conclusion=="success")|((.completedAt|fromdate)-(.startedAt|fromdate))][0]),([.steps[]|select(.name=="Judge runs")|.conclusion][0])]|@tsv' <perf views>`. December = run `createdAt` 2026-12; percentiles by `sort -n` (p10 = value ⌊0.1n⌋+1, p90 = ⌊0.9n⌋).
- **C7** a red run's cause: `gh run view <id> --log-failed | grep -E 'RuleID|File:|ERROR|##\[error\]|failed in runs'` (gitleaks, stryker, lighthouse); perf attempt 1: `gh run view <id> --attempt 1 --log | grep -E 'perf: |note: '`.
- **C9** CodeQL remarks (run by the pilot on 27 Dec, filtered by author github-advanced-security; not run in this session): `gh api --paginate 'repos/Bassov/photobooks/pulls/comments?since=2026-10-01T00:00:00Z'`.

Limits: "real" assumes the next green commit fixed the red one. A flake that nobody re-ran but that a later commit happened to pass counts as real, so real counts are upper bounds. Job minutes come from samples of 30–75 runs. CodeQL alerts were counted, not judged.
