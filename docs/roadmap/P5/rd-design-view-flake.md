# rd-design-view-flake

Tag: lite
Milestone: P5
Title: Bug: /next-roadmap-item rd-design-view-flake
Status: done

## Scope

- [x] `e2e/kit-next-design-view.spec.ts` D2 ('each switch hides its layer; off reads --ink-3 with no ground; …') no longer fails intermittently: the off switches' colour and ground are read once settled, not mid the 120 ms `--t-state` fade of the hover tint the pointer just left (CI read `rgba(18, 19, 17, 0)` for `rgba(0, 0, 0, 0)`).
- [x] Done when: the spec passes 30/30 with `--repeat-each=30`; other readers of the view switch's styles are fixed or listed in the PR; `e2e/kit-next-design-*.spec.ts` green; `uikit/src/**` untouched.
- **Browser check:** e2e only (kit test race; no product change).
