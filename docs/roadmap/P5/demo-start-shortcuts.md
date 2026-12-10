# demo-start-shortcuts

Tag: lite
Milestone: P5
Title: Bug: /next-roadmap-item demo-start-shortcuts
Status: done

## Scope

- [ ] In the new kit's `#/demo` on First run and Books, the top bar `…` › `Shortcuts` opens rd-frame's Shortcuts sheet over Start (as a book's top bar does); Esc or its × close it and the focus returns to `…`. Every other row of Start's `…` (`Settings`) changes the page. Lane: `uikit/next/src/start/**` plus one new e2e file.
- **Browser check:** `e2e/kit-next-demo-fix-start-shortcuts.spec.ts` at 1440×900 (sheet and its heading painted on top, Esc / × close, focus on `…`, `Settings` leads to Settings).
