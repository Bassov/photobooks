# demo-cover-master-bar

Tag: lite
Milestone: P5
Title: Bug: /next-roadmap-item demo-cover-master-bar
Status: done

## Scope

Owner review 2026-12-10 (code-read "Other controls" 9, 10, 12): in the new kit's `#/demo` the top bar on the Cover screen, the Endpaper screen and an open master does nothing for `Finish`, `Preview` and (on a master) the mode switch. Kit-only (`uikit/next/src/cover/demo/**`, `uikit/next/src/masters/**`); off-limit lanes (`frame/TopBar/**`, `book/demo/BookDemo.tsx`, `demo/parts/DesignPart.tsx`, `demo/joins.ts`) are not edited.

- [x] `Finish` on the Cover and Endpaper screens and on a master opens the demo's Finish sheet, as from Arrange
- [x] `Preview` on those screens opens the session's book in the Preview layer, as from Arrange
- [x] On a master the mode switch's Arrange / Design leaves the master for its spread in that mode
- [x] New `e2e/kit-next-demo-fix-cover-master-bar.spec.ts` (< 250 lines), `#/demo` at 1440×900, each control from each named screen
- **Browser check:** `#/demo` › Cover, its `Next spread` (Front endpaper), Masters › A: Finish shows the sheet, Preview the book in the hand; on master A, Arrange lands on Spread, Design on Design
- **Done when:** the e2e above passes; the PR body lists each control/screen as fixed or left out with a reason
