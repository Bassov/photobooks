# rd-design-text

Tag: feature
Milestone: P5
Title: Bug: /next-roadmap-item rd-design-text
Status: done

## Scope

Redesign program stage `rd-design`, item D16 (after D7): text frames on the page in Design, kit only, new tree
`uikit/next/` only. Design: the Studio hand-offs `rd-design` 4.2 and 4.6 (`07`, `07b`, `37` row 2), `rd-design-1`,
`rd-masters-1` and the Designer specs `rd-design` (3 row `TextFrame`; 4.2 the Text tool's click; 5 TX01–TX06; 6 D16;
7 D16), `rd-design-1` (4.1, 6: no turn place while typing) and `rd-masters-1` (4.5, 6 D16: the `+` of a frame with a
short side). Owner decisions D8 (no interface size), D9, D10.11. Not here: the inspector's Text section, live parts,
`From photo` (D17), the frame menu's `Edit text` (D14).

- [ ] `TextFrame`: Title (500 2.2cqw / 1.2, −0.01em, `#232220`) and Body (400 0.92cqw / 1.45); at rest the type alone,
      no line; under the pointer 1 px ink; selected 2 px ink and the handles; text that does not fit shows the `+`
      (13 × 13, `--surface`, ring 1.5 px ink, mono 12 / 500) inside the lower right corner, beside the corner handle
      when the frame shows the `line` set, at its resting place otherwise (rd-masters-1 4.5); empty at rest: inset 1 px
      ink 18 % and `Text` (mono 11 `--ink-2`) 7 px in from the top left
- [ ] Typing: a double click, Enter or a new frame puts the caret (`max(1.5px, .06em)` × 1em ink) in; keys type,
      Backspace, arrows move the caret; the frame keeps its 2 px line and has no handles and no turn place
      (`data-turn`) 11 px out of its corner; Esc or a press elsewhere ends typing and leaves the frame selected
- [ ] The Text tool (`T`): a click on a page makes a 60 × 14 mm Body text frame with its top left corner at the click,
      moved inside the page when it would cross its edge, with the caret in it; a drag draws one; the tool goes back to
      Select
- [ ] Scenarios TX01 `Typing`, TX02 `New text frame`, TX03 `At rest`, TX04 `Under the pointer`, TX05 `Selected`, TX06
      `Empty, at rest` (`text-frames/01-text-frames.ts`), the feature `text-frames` in `pages/rd-design.ts`
- **Browser check:** `/uikit/next/#/full/text-frames?scenario=Selected` at 1440 × 900: the frame 222.5 × 75 at 609.6,
  256.9 with the 2 px line and eight handles, the `+` 19 px over the lower right corner; `New text frame`: the caret,
  no handles, 11 px out of the corner no `data-turn`; Esc: the handles back. Text tool click on page 7: 113.1 × 26.4.
- **Done when:** new `e2e/kit-next-design-text.spec.ts` green at 1440 × 900 for every D16 check line of the three
  specs, TX01–TX06 (≤ 0.5 px; the caret and the `+` checked by paint once); existing `e2e/kit-next-design-*.spec.ts`
  green; `pnpm uikit:build && pnpm uikit:qa:quick` green; `uikit/src/**` untouched
