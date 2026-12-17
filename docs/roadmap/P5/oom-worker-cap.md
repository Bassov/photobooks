# oom-worker-cap

Tag: lite
Milestone: P5
Title: Bug: /next-roadmap-item oom-worker-cap
Status: done

## Scope

- [x] Find the node process the kernel OOM killer took at 2026-12-17 15:05 (22.7 GB anon RSS, cgroup `photobooks-orch.service`) and cap it where it belongs.
- **Culprit:** `vite build` (from `pnpm build`) that the polka-site-swap worker ran at 13:43 in a scratch copy of the tree, `.cache/agent/cfclone` (`git archive HEAD | tar -x`, `node_modules` symlinked to the main checkout). It stayed at `transforming...` for 82 min and grew to 22.7 GB RSS + ~10.5 GB swap (unit peak 24.4G + 11.2G swap) until the kill.
- **Leak:** `@tailwindcss/vite` automatic source detection. It applies `.gitignore` only inside a git repo; the copy had no `.git`, so the scan followed the symlinked `node_modules` and never finished. Bisect: the same copy builds with `git init` (1.89 GB) and without `tailwindcss()` (1.61 GB).
- **Fix:** `styles/app.css` imports the utilities with `source(none)` and lists `@source` for `index.html`, `src`, `uikit/src`. The build no longer depends on `.git`. Max RSS of `pnpm exec vite build` (`/usr/bin/time -v`, systemd scope `MemoryMax=6G`):
  - worktree before 1.93 GB / 2.7 s; after 1.85 GB / 3.9 s.
  - no-`.git` copy before: cgroup OOM at 6 GB after ~50 s (twice), still `transforming...`; after 1.86 GB / 3.5 s.
- Side effect: `oldTreeMount` CSS 135.8 KB → 55.4 KB. The dropped utilities were only in files outside the app (`e2e/fixtures/kit-archive-src`, `uikit/public/archive`, docs, CSS comments, SVG paths). Live classes (e.g. `h-7!`) stay.
- Guard: `src/ui/tailwindSources.test.ts`.
- **Browser check:** none: the shipped CSS loses only classes that no app source uses.

## Done

- Orchestrator cap and the Owner's push question: PR body (`## For the pilot`).
- Not done (off limits): `e2e/fixtures/kit-archive-src/index.css` still uses `@import "tailwindcss"` with the automatic scan.
