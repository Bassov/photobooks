# rd-masters-r78-master-text

Tag: lite
Milestone: P5
Title: Bug: /next-roadmap-item rd-masters-r78-master-text
Status: done

## Scope

Round 78 of the redesign stage `rd-masters` (Designer parity p5, kit only, `uikit/next/`). A master's text on a spread
is drawn, answers and reads its words as the master's own item (hand-off rd-masters 4.4, 4.5).

- [ ] M244: B's `Chapter title` on a spread that takes B is drawn in the master's type (italic 400, 4.4cqw, line 1,
      letter-spacing 0, rgb(91,95,89), no padding), not the spread's title type.
- [ ] M245: a master's text the spread has no item of its own for answers as a running head does: 1 px ink under the
      pointer, status `Right-click to change this on the spread. It comes from master B`, menu `Override on this
spread` / `Hide on this spread`, Ctrl Shift click overrides; words `Text, left` / `Text, right`, `This text is the
spread’s own now. Master B no longer changes it`, `Text hidden on pages 7–8`.
- [ ] M246: words typed into a master's text reach its spreads (words, type, alignment); an item the spread overrode
      keeps its own words.
- [ ] New `e2e/kit-next-masters-r78-master-text.spec.ts` pins the three Musts (incl. a paint check of the hover line);
      existing masters specs stay green.
- **Browser check:** kit `#/next` masters `master-items` scenario: spread that takes B, master A edited from the list.
