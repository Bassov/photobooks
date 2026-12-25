# Photobooks

Local-first photobook editor. Vite + React + TypeScript with OpenSpec, verify loop, and CI.

## Requirements

- Node.js 22 (`.nvmrc` pins major `22`; the release build uses that / `NODE_VERSION`, not a fragile asdf patch pin)
- pnpm 10 (`corepack enable`)

## Setup

```bash
pnpm install
pnpm exec playwright install chromium
# Prefer system deps (needs sudo):
#   pnpm exec playwright install-deps chromium
# Or without sudo (WSL): extract libs into .local_dev/ (gitignored):
#   pnpm playwright:libs
pnpm dev
```

`pnpm test:e2e` / `pnpm verify` auto-load `.local_dev/playwright-libs` via `scripts/with-playwright-env.mjs` when present.

## Scripts

| Command                  | Description                                                                   |
| ------------------------ | ----------------------------------------------------------------------------- |
| `pnpm dev`               | Vite dev server                                                               |
| `pnpm typecheck`         | TypeScript project build check                                                |
| `pnpm build`             | Typecheck and production build                                                |
| `pnpm preview`           | Preview production build                                                      |
| `pnpm deploy`            | Build + deploy to Cloudflare Workers                                          |
| `pnpm deploy:preview`    | Build + upload a Workers preview version                                      |
| `pnpm lint`              | ESLint (strict-type-checked, max-warnings=0)                                  |
| `pnpm format`            | Prettier write                                                                |
| `pnpm deps`              | dependency-cruiser layer rules                                                |
| `pnpm knip`              | Unused exports / dependencies                                                 |
| `pnpm test`              | Vitest unit + PBT                                                             |
| `pnpm test:e2e`          | Playwright                                                                    |
| `pnpm test:lhci`         | Build + Lighthouse CI (`budget.json`)                                         |
| `pnpm stryker`           | Full mutation testing                                                         |
| `pnpm stryker:diff`      | Mutations on changed line ranges vs `origin/main` (B + CI; not in check:fast) |
| `pnpm check:fast`        | A: typecheck + lint + deps + knip + diff-scoped vitest + patch-coverage       |
| `pnpm check`             | alias of `check:fast`                                                         |
| `pnpm check:integrity`   | C1: openspec-budget / codecov-yml                                             |
| `pnpm verify:fast`       | alias of `check:fast`                                                         |
| `pnpm verify:fast:quiet` | alias of `check:fast`                                                         |
| `pnpm verify`            | check:fast + Playwright                                                       |
| `pnpm test:e2e:quiet`    | Playwright with dot reporter                                                  |
| `pnpm bench`             | Vitest benchmarks                                                             |

Lefthook: pre-commit lint/format on staged files; pre-push is `ts-rig-ci hook-pre-push` (A+C1; no stryker). Hand-push always pays both; thin finish skip rules: `docs/agent-loop.md`. E2e / `stryker:diff` stay in CI / agent B.

## OpenSpec / agent loop

- Loop SoT: [`docs/agent-loop.md`](docs/agent-loop.md) (stages, A/B/C, stamp, thin finish)
- Artifact config: `openspec/config.yaml` (proposal/design/tasks shape + change-quality rules)
- Skills/commands/reviewers/rules: Claude Code only, under `.claude/` (`skills/`, `commands/`, `agents/`, `rules/`) + `CLAUDE.md` (harness: `docs/agent-loop.md`)
- Unattended: `/task <slug>` runs the task in `.cache/agent/task.md` (executes the loop SoT; how to work without the factory: `AGENTS.md` "Docs")

## CI

GitHub Actions: `checks` (typecheck, lint, format, coverage floors, audit, Codecov `unit` flag), `integration` (e2e + Codecov `e2e` flag; `codecov/patch` merges both), `lighthouse` (PR + `main`), `stryker-diff` (PR + mutation comment), `stryker-full` (nightly), `dependency-review`, `gitleaks`, CodeQL.

PR reports (comments): one CI report comment (coverage, Lighthouse, mutation sections; `ci-gates` spec). Install the [Codecov GitHub App](https://github.com/apps/codecov) when coverage-relevant files change.

Operators: add repository secret `CODECOV_TOKEN` (Codecov upload / PR comments). In GitHub → Settings → Code security, enable Secret scanning and Push protection.

## Hosting (Cloudflare Workers Free)

The Worker serves `dist/` as a SPA (`wrangler.jsonc`). Static asset requests are free/unlimited on the Workers Free plan; the script (`src/worker/index.ts`) runs only for `run_worker_first` paths — the Cloudflare API relay `/api/cf/*` used by hosting setup — so page traffic does not consume the free daily Workers request quota. Keep it that way: no other `run_worker_first` paths.

Production URL (Workers Free, assets-only): https://photobooks.photobooks-bassov.workers.dev

**Release by tag.** Nothing is built or deployed by a pull request or by a commit to `main`. The site is released by a tag `site-YYYY-MM-DD` on a `main` commit: the commit is built (`pnpm install && pnpm build`, output `./dist` from `wrangler.jsonc`) and uploaded under the alias `preview`. The release is live once the alias opens and the commit's checks are green. This is the one place that describes it; specs and agent docs point here.

Local deploy (requires `wrangler login` or API token):

```bash
pnpm deploy
```
