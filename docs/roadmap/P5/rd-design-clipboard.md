# rd-design-clipboard

Tag: feature
Milestone: P5
Title: Bug: /next-roadmap-item rd-design-clipboard
Status: done

## Scope

Redesign program stage `rd-design`, item D15 (after D14, D8; F6 `Toast`): the clipboard, Duplicate and Delete in
Design, kit only, new tree `uikit/next/` only. Design: the Studio hand-off `rd-design` 4.4 (`39`) and the Designer
spec `rd-design` (4.4; 5 `frame-context-menu` FM07–FM10; 6 D15; 7 D15). Owner decisions D8 (no interface size), D9,
D10.11. Not here: the photo rows of the menu (D17, D18, D20), the text inspector (D17), crop (D20).

- [ ] `Ctrl C`, `Ctrl X`, `Ctrl V`, `Ctrl D`, `Del` / `Backspace` on the spread and the frame menu's `Cut`, `Copy`,
      `Paste`, `Duplicate`, `Delete frame` / `Delete N frames` act on the selection; the clipboard lives for the
      kit's session; `Paste` in the menu is on once something is copied
- [ ] Copy: the status line says `3 frames copied` (the count 600 ink) for 2.5 s; Cut, Paste and Duplicate say
      nothing. Paste on the spread the frames came from, and Duplicate, put the copies 5 mm down and to the right,
      kept inside the spread, and select them; a pasted photo frame keeps its photo and is never locked; another
      spread keeps their place
- [ ] Del: a selection with photos leaves the F6 toast `Frame deleted. Its photo is back in the tray` /
      `3 frames deleted. Their 2 photos are back in the tray` with `Undo`, which brings the frames and photos back
      (as Ctrl Z does); empty and text frames leave without a toast; locked frames stay (Cut and Del act on the
      others). Each command is one named step of Undo
- [ ] Scenarios FM07 `Copied`, FM08 `Pasted on the same spread`, FM09 `Frame deleted`, FM10 `Three frames deleted`
      (`frame-context-menu/02-clipboard.ts`)
- **Browser check:** `/uikit/next/#/full/frame-context-menu?scenario=Three%20frames` at 1440 × 900: `Copy` shows
  `3 frames copied` for 2.5 s; `Ctrl V` puts three frames 5 mm down and right, selected; `Del` on the hero shows the
  toast with `Undo`, which brings the hero and its photo back.
- **Done when:** new `e2e/kit-next-design-clipboard.spec.ts` green at 1440 × 900 for FM07–FM10 and every D15 check
  line (≤ 0.5 px; the 2.5 s sentence; the 5 mm offset and the selection; the toast's words and `Undo` bringing frame
  and photo back, checked by paint once; empty and text frames leave without a toast); existing
  `e2e/kit-next-design-*.spec.ts` green; `pnpm uikit:build && pnpm uikit:qa:quick` green; `uikit/src/**` untouched
