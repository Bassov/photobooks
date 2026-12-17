# factory-research

Tag: lite
Milestone: P5
Title: Bug: /next-roadmap-item factory-research
Status: done

## Scope

Owner research (2026-12-17): how the agent factory works and what to improve for quality and cost. Docs only: changes no rules, gates, workflows or product code.

- [x] Report `docs/research/factory-research-2026-12-17.md` (Russian, for the Owner) with four parts: how the factory works today (lifecycle diagram, last-30-day numbers, each with its source); Claude capabilities for quality and cost (fit per role, effect, risk, links); other factories / agent systems and what to take (links); project and language quality/testing approaches against what the repo already has.
- [x] Ranked table of the top 10 recommendations: effect (quality / cost / speed), effort, risk, Owner decision (PLAN classes).
- [x] PDF of the report (A4, Cyrillic fonts, ≤10 MB) built with the repo's Playwright Chromium, written outside the repo to the orchestrator's `shared/research/`; not committed.
- **Browser check:** none (docs only).

## Done when

- The PDF exists, ≤10 MB, with all four parts and the ranked table; every number in part 1 has a source; every external claim in parts 2–3 has a link.
- PR touches only `docs/research/**` and this item.
