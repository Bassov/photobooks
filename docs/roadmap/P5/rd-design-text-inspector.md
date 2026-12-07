# rd-design-text-inspector

Tag: feature
Milestone: P5
Title: Bug: /next-roadmap-item rd-design-text-inspector
Status: done

## Scope

Redesign program stage `rd-design`, item D17 (after D16, D9): the inspector's Text section for a text frame in
Design, kit only, new tree `uikit/next/` only. Design: the Studio hand-off `rd-design` 4.6 (`07`, `07b`;
`_insp.js` `text`, `_design.js` `textSec`) and the Designer spec `rd-design` (3 row `TextSection`; 4.6; 5
`text-frames` TX01 panel, TX07, TX08; 6 D17; 7 D17). Owner decisions D8 (no interface size), D9, D10.11. Not
here: the clipboard (D15), the crop (D20), the Frame section of a text frame.

- [ ] `TextSection` in the inspector of one selected text frame (header `Text`, the page): `Style` `Title` /
      `Caption` / `Body` 30 tall, `Align` left / centre / right in 184 × 30, the field 268 wide (min 52, radius 6,
      inset 1 px `--edge`, padding 7 8, 13 / 1.7, `Type on the page, or here` `--ink-3` when empty), `Insert`
      `Date` `Title` `Caption` `Camera` `Spread` (23.5 tall, 5 apart, wrapping from x 100), `From photo` 184 × 28
      with the first live part, the warning (31.5 tall) with the first hidden line; 312.5 tall with both, 237 with
      neither
- [ ] Live parts: `Insert` puts a chip (19.5 tall, 500 11.5, padding 4 7, radius 4, ink 9 %) at the caret (the
      page's or the field's; at the end with none); on the page a part is plain text, one with nothing to say is
      left out with the mark before it; `From photo` lists the spread's photo frames in reading order (`Photo on
page 7`, `Photo 2 on page 7`) and shows the named frame's 1 px line while its row has the pointer
- [ ] On the frame: Body 0.92cqw / 1.45, Caption 0.8cqw / 1.3 mono `--ink-2`, Title as D16; align moves the
      lines; scenarios TX07 `Body with live parts`, TX08 `From photo, the list open`
      (`text-frames/02-text-inspector.ts`)
- **Browser check:** `/uikit/next/#/full/text-frames?scenario=Body%20with%20live%20parts` at 1440 × 900: the Text
  section 312.5 tall with the chips `Caption`, `Date`, `From photo` `Photo on page 7` and `Text overflows the
frame, 1 line hidden`; on the page `Under the break at Waimea. 9 February 2026` in Body; `New text frame`: 237
  tall, `Insert` `Date` puts `9 February 2026` at the caret.
- **Done when:** new `e2e/kit-next-design-text-inspector.spec.ts` green at 1440 × 900 for the D17 check line, TX01
  panel, TX07, TX08 (≤ 0.5 px; the chip checked by paint once); existing `e2e/kit-next-design-*.spec.ts` green;
  `pnpm uikit:build && pnpm uikit:qa:quick` green; `uikit/src/**` untouched
