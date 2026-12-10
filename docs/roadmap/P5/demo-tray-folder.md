# demo-tray-folder

Tag: lite
Milestone: P5
Title: Bug: /next-roadmap-item demo-tray-folder
Status: done

## Scope

- [x] In `#/demo` the tray's folder menu works on every place that shows it (Whole book, Spread, Cover, Endpaper, Design): with no handler passed, `Check for new photos` shows the note `No new photos in <folder>`, and `Change photo folder…` opens the demo folder question; `Choose a folder…` puts the other sample folder's name on the folder button. The fallback lives in the tray (`frame/Tray/**`), so no demo page is edited.
- **Done when:** new `e2e/kit-next-demo-fix-tray-folder.spec.ts` (< 200 lines, 1440×900): on Spread and Cover, Check shows the note text; Change opens the picker and after choosing a folder the tray's folder button shows its name. Unit test for the new tray folder logic.
- **Browser check:** `#/demo?scenario=Spread` and `#/demo?scenario=Cover`: open the folder button's menu, try both rows.
- Out of scope: `Fill empty frames` (needs BookDemo, held by #1018).
