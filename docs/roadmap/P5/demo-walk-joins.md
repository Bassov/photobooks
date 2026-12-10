# demo-walk-joins

Tag: lite
Milestone: P5
Title: Bug: /next-roadmap-item demo-walk-joins
Status: done

## Scope

Owner 2026-12-10, top priority (the talk of 11 Dec 2026): nothing on the walk of the new kit's `#/demo` is a dead
end (Studio review `demo-owner-2026-12-10`, TASKS.md order 1, README rows 7, 8, 10). Kit only, new tree
`uikit/next/`. Designer spec rd-demo 4.3 (the book's `Finish`, `Preview` → their screens), 4.5 (`toBooks`,
`toSettings` from the book's `…`), rd-cover 4.5 (pager order Cover, Front endpaper, 1–2 … last, Back endpaper).
Not here: the drawn frame's id (demo-draw-id), snapping (demo-snap-axis), rulers (demo-rulers), the photo panel
(demo-photo-panel), `All layouts`, the Spread panel's masters, the size button.

- [ ] Previous / Next spread in Arrange (`book/demo/BookDemo.tsx` SpreadBar): the next or previous spread; at the
      book's ends the Front / Back endpaper where the Cover stage holds the frame
- [ ] The top bar in Design, on Masters and on a master being edited (they run under no walk,
      `demo/parts/DesignPart.tsx`): `‹ Books`, `Preview`, `Finish`, `…` › `Settings` and the mode switch reach their
      screens through the bar's joins (`frame/TopBar/barJoins.ts`), each giving the place's changes back first
- **Browser check:** `/uikit/next/#/demo?scenario=Books`, open Ruby, `Design`, `‹ Whole book` (Masters):
  `‹ Books` is Books; again to Masters and `Arrange`: the whole book in Arrange; Design's `Preview`, `Finish`,
  `…` › `Settings` each open; a spread in Arrange: `›` thrice and `‹` turn the spread every time.
- **Done when:** new `e2e/kit-next-demo-fix-walk-joins.spec.ts` green: Previous / Next in Arrange on 3 spreads and
  from the Cover through the endpapers (0 dead presses); one table of places (spread Arrange, spread Design, whole
  book Arrange, Masters, master edited) × (`‹` back, Preview, Finish, Settings, mode switch), each its screen.
