# e2e-resting-geometry

Tag: lite
Milestone: P5
Title: Bug: /next-roadmap-item e2e-resting-geometry
Status: done

Process item P-20261207-0315-1: kit-next e2e specs read geometry/timing only after motion has stopped, through one shared helper built on the existing `e2e/fixtures/animationsSettled.ts`, so new specs stop failing on loaded CI shards.

## Scope

- [x] `e2e/fixtures/restingBoxes.ts`: `restingBoxes(...locators)` awaits animationsSettled on each locator, then reads all rects in ONE evaluate; `resting(loc)` for one box. A spec checks a tile mid-transition returns the end rect.
- [x] Move to it: `kit-next-shelf-row` (delete its local settled()), `kit-next-book-tray-remove` (expectCrossOn), `kit-next-design-styles`, `kit-next-shelf-long-row`, `kit-next-book-carry` (Esc check asserts DOM state after animationsSettled, not wall-clock ms; keep the #871 DP03 fix). Every assertion and tolerance kept; only how/when the value is read changes.
- [x] `docs/agent-loop.md` next to the paintProbe line and `.claude/skills/write-tests/SKILL.md` next to assertDocumentFitsViewport: one line each.
- [x] ESLint, `e2e/kit-next-*.spec.ts` only: `no-restricted-syntax` warning on a direct `.boundingBox()`, pointing to restingBoxes.
- **Done when:** the 5 specs pass `--repeat-each=5` with default workers locally; no tolerance/timeout raised, no waitForTimeout; local settled()/box helpers in moved specs deleted (net negative lines in e2e/); rule_lines grows by ≤4.
- **Expect:** first_pass_rate 0.50 → ≥0.65 within 30 runs; resume_rate ≤0.10; worker_turns_p50 ≤60; hours_to_merge_p50 ≤0.8.
- **Browser check:** none (test infrastructure only; no product code).
