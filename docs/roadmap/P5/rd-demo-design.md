# rd-demo-design

Tag: feature
Milestone: P5
Title: Bug: /next-roadmap-item rd-demo-design
Status: done

## Scope

Redesign program stage `rd-demo`, item X8 (after X6, P2, X11, M5): Design and Masters joins of the walk on `#/demo`
of the new kit, kit only, new tree `uikit/next/` only. Design: Designer spec `rd-demo` 4.1 (`BookAt` design /
masters / master), 4.5 (`at`, `keepBook`; Design opens any spread through `designSpreadOf`, gives back the frames'
boxes and photographs), 6 X8, 7 X8; spec `rd-demo-1` 4.7 and 7 X8 win where they differ (`OpenBook.design` goes;
what Design made is `spread.made`). Owner decisions D8 (no interface size), D9, D10.11.

- [x] `demo/book.ts`: `designSpreadOf(book, index, master)` (any spread's frames from its layout, photographs and
      `spread.made`: boxes, layer order, turns, styles, text frames; the master's items; pages 7–8 and 11–12 keep
      Design's ids, grid and guides) and `madeSpreadOf` (leaving Design writes the spread back: photographs by slot,
      `made` layers and boxes, a new frame a new slot); `OpenBook.design` gone; `OpenBook.masterList`
- [x] Design in the walk: `DesignDemo` takes the session's book (`book` prop) and gives it back on the bar's Back
      (Masters) and `Arrange`; the pager keeps every spread's frames, turns and styles; the frame's style is
      Design's state (not the panel's)
- [x] Masters in the walk: `editDemo` takes the session's masters (`walk` prop): a master opened is
      `{ view: "master" }`, `Done` gives the book back (`keepBook({ masters, masterList })`) and `{ view: "masters" }`;
      a spread pressed on the whole book opens it in Design; the paper draws each spread's master from the book and
      a master's page numbers switched off
- **Browser check:** `/uikit/next/#/demo?scenario=Spread`: `Design`, move the hero, give it `Hairline`, turn s1 4°,
  draw a Body frame, `Arrange`: the spread, the whole book's cell and Preview show all of it; Back in Design gives
  Masters (`#/screen/masters`), master A's page numbers off and `Done`: the spreads of A lose their numbers.
- **Done when:** new `e2e/kit-next-demo-design.spec.ts` green at 1440 × 900, walked by the product's own controls:
  Design from any spread (pages 7–8 and another), the round trip of a moved frame, a style, a turn and a Body frame
  checked by paint on the Arrange spread and shown in the whole book and Preview; Masters and master A opened,
  edited, `Done` returns, the change reaches the spreads that take A; the strip's place and its page
  (`#/screen/design`, `#/screen/masters`). Unit tests in `demo/book.test.ts` (`designSpreadOf`, the write-back).
  `e2e/kit-next-demo-*`, `kit-next-design-*`, `kit-next-masters-edit`, `kit-next-masters-inspector`,
  `kit-next-pages` pass unchanged; old kit untouched.
