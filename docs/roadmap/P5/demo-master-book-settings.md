# demo-master-book-settings

Tag: lite
Milestone: P5
Title: Bug: /next-roadmap-item demo-master-book-settings
Status: done

## Scope

Owner review 2026-12-10 (dead-control backlog of #1021, row 14): in the new kit's `#/demo`, on a master being edited, the Inspector's `Change in Book settings` goes nowhere. Kit-only (`uikit/next/src/masters/**`): the link reads the demo's `SizePopoverContext` (#1014) and opens the same Book settings as the size button; `demo/Product.tsx`, `demo/sizePopover.tsx` and the open PRs' lanes are not edited.

- [x] `Change in Book settings` on a master being edited opens Book settings with its Page numbers group in view
- [x] Esc closes Book settings; the focus is back on the link and the same master is still being edited
- [x] New `e2e/kit-next-demo-fix-master-book-settings.spec.ts` (< 200 lines), `#/demo` at 1440×900
- **Browser check:** `#/demo` › Masters › A › `Change in Book settings`: Book settings opens, `Page numbers` and its `Show` switch in view; Esc closes it, Master A still in the Inspector
- **Done when:** the e2e above passes; the PR body lists every no-op control in `masters/**` as fixed or left out with a reason
