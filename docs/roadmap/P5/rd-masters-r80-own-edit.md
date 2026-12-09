# rd-masters-r80-own-edit

Tag: lite
Milestone: P5
Title: Bug: /next-roadmap-item rd-masters-r80-own-edit
Status: done

## Scope

Round 80 of the redesign stage `rd-masters` (Designer parity p7, kit only, `uikit/next/`). A master's running head or
page number made the spread's own is changed on the page as B's `Chapter title` is after Round 79, and an item kept
when the spread takes another master is the spread's own text frame (hand-off rd-masters 4.5; Spec 4.5, 4.2).

- [ ] M249: master A's overridden running head and page number are moved by a drag, sized by a handle and by the
      panel's X, Y, W, H, take the words typed in the panel's Text field on the page, and their row of `Changed on
this spread` reads `moved`, `edited`, `moved, edited`.
- [ ] M250: an item kept when the spread takes another master (A's left head on B; B's title made the spread's own,
      then A), selected, has no tag, inspector `Text` / `Page 7` with no `Reset to master` and no `Hide on this
spread`, a text frame's menu, and Del removes it.
- [ ] New `e2e/kit-next-masters-r80-own-edit.spec.ts` pins both Musts (incl. a paint check that the typed words are
      painted); existing masters specs stay green.
- **Browser check:** kit `#/next` masters `master-items` scenario `The list, a row under the pointer`: Ctrl Shift
  click on the right head and on the page number `7`, then drag, handle, panel X, typed ` x`, Esc, the row; scenario
  `Master changed from the inspector`: a click on the kept left head; B's title overridden, the spread takes A.
