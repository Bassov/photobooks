# rd-masters-r79-master-own

Tag: lite
Milestone: P5
Title: Bug: /next-roadmap-item rd-masters-r79-master-own
Status: done

## Scope

Round 79 of the redesign stage `rd-masters` (Designer parity p6, kit only, `uikit/next/`). A master's text made the
spread's own (Override from its menu, or Ctrl Shift click) is the spread's own item as an overridden running head is
(hand-off rd-masters 4.5), and is drawn once.

- [ ] M247: B's `Chapter title` and a text drawn on A, after Override (menu or Ctrl Shift click), are selected where
      they stand: 2 px line and handles, tag `changed from master B`, inspector `Text` / `Page 7, changed from master
B` with `Reset to master` and `Hide on this spread`, menu `Edit text` / `Reset to master` / `Hide on this spread`;
      they take the pointer again: moved by a drag, sized, typed in from the panel's field, Del hides with the toast.
- [ ] M248: a running head whose alignment was changed on its master, overridden on the spread, is drawn once (the
      spread's own, in the master's box) and is selected as M247.
- [ ] New `e2e/kit-next-masters-r79-master-own.spec.ts` pins both Musts (incl. a paint check that one head is
      painted and the selection line is drawn); existing masters specs stay green.
- **Browser check:** kit `#/next` masters `master-items` scenario `The list, a row under the pointer`: B's title
  overridden; master A's right head centred, then overridden on the spread.
