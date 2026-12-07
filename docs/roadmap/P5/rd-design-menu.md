# rd-design-menu

Tag: feature
Milestone: P5
Title: Bug: /next-roadmap-item rd-design-menu
Status: done

## Scope

Redesign program stage `rd-design`, item D14 (after D6, D9; F8 `Menu`): the frame menu in Design, kit only, new tree
`uikit/next/` only. Design: the Studio hand-off `rd-design` 4.4 (`05c`, `39`, `08`; `_design.js` `MENUS`, `MENU_W`)
and the Designer spec `rd-design` (2 row `FrameMenu`; 5 `frame-context-menu` FM01–FM06; 6 D14; 7 D14). Owner
decisions D8 (no interface size), D9, D10.11. Not here: what Cut, Copy, Paste, Duplicate and Delete do, the copy's
sentence and the Del toasts (D15, FM07–FM10); their rows are shown and do nothing yet.

- [ ] `FrameMenu` (`kind`: photo, empty, text, locked, several) on F8's `Menu`: 214 wide, padding 6, radius 12; row 28
      tall, 13 px, the key at the right in mono 11.5 `--ink-2`; rule 1 px, margin 5 4; a row that cannot act now is
      off (`--ink-3`) and inert. Rows as `MENUS`: photo 448 tall, empty and text 364, locked 448 (`Cut` and
      `Delete frame` off, `Unlock`), several 325 (`08`, `Delete 3 frames`); `Paste` off with nothing copied; an order
      row off at the end of its way
- [ ] Opening: a right click on a frame (selected first when it is not) opens it at the pointer; `Shift F10` (or the
      menu key) at the selected frame's lower left corner (the group's with several); a right click on the paper
      opens nothing; Esc or a press elsewhere closes it and the keys go back to the spread
- [ ] The order rows move the selection in the spread's stack: the photo inspector's `layer n of m` follows, and its
      own Order buttons share the stack; `Lock` / `Unlock` act as `Ctrl L`; `Edit text` types in the frame
- [ ] Scenarios FM01 `Photo frame`, FM02 `Empty frame`, FM03 `Text frame`, FM04 `Locked frame`, FM05 `Three frames`,
      FM06 `From the keyboard` (`frame-context-menu/01-menu.ts`), the feature `frame-context-menu` in
      `pages/rd-design.ts`
- **Browser check:** `/uikit/next/#/full/frame-context-menu?scenario=Photo%20frame` at 1440 × 900: the menu 214 × 448
  beside the hero; `Paste` grey and a click on it leaves the menu open; `Bring forward` turns the inspector's
  `layer 2 of 6` into `layer 3 of 6`; Esc, then `Shift F10` opens it again at the hero's lower left corner.
- **Done when:** new `e2e/kit-next-design-menu.spec.ts` green at 1440 × 900 for FM01–FM06 and every D14 check line
  (≤ 0.5 px; the widths and the five heights; an off row inert and painted `--ink-3`; the `Shift F10` place; an order
  row changes `layer n of m`); existing `e2e/kit-next-design-*.spec.ts` green; `pnpm uikit:build && pnpm
uikit:qa:quick` green; `uikit/src/**` untouched
