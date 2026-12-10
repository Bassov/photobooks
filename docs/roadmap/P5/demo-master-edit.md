# demo-master-edit

Tag: lite
Milestone: P5
Title: Bug: /next-roadmap-item demo-master-edit
Status: done

## Scope

Owner review 2026-12-10 (dead-control backlog of #1021): in the new kit's `#/demo`, on a master being edited, the bar's `Rulers` toggles a view nothing draws, and `Same on all sides` seems to change nothing. Kit-only (`uikit/next/src/masters/**`); `design/Rulers/**` and the open PRs' lanes are not edited. `Change in Book settings` waits for #1014's size popover.

- [x] `Rulers` on a master shows rd-design's rulers as Design does (top and left, under the band), measuring the master's spread; off takes them away
- [x] `Same on all sides` off: the four margin fields (Top, Bottom, Inside, Outside) each move only their own edge of the master's margin guide
- [x] New `e2e/kit-next-demo-fix-master-edit.spec.ts` (< 200 lines), `#/demo` at 1440×900
- **Browser check:** `#/demo` › Masters › A: `Rulers` shows the top and left rulers, their 0 at the paper's corner; `Same on all sides` off, Inside 40 moves the right page's inner margin line
- **Done when:** the e2e above passes; the PR body lists each caller as fixed or left out with a reason
