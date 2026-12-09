# rd-cover-text-pick

Tag: lite
Milestone: P5
Title: Bug: /next-roadmap-item rd-cover-text-pick
Status: done

## Scope

Designer spec rd-design-2-1 section 4, item C23 (kit only, `uikit/next/`): the words picked while typing on the cover
get the line-high ground of the Design pick instead of the text's colour at 22 % under the letters only.

- [ ] `.pk-covertext-sel`: no background of its own; a `::before` 1lh high, centred on the line, under the words
      (`z-index: -1` in an isolated `.pk-covertext`): `rgba(18, 19, 17, 0.16)`, `rgba(244, 245, 241, 0.24)` on
      `data-tone="light"`. The caret is unchanged.
- [ ] A scenario's start can pick words of the draft (`text.picked`, the caret at the pick's start as after Shift ←):
      `Back text typed, words picked` and `Dark colour: text typed, words picked`, `o swim` picked.
- [ ] `e2e/kit-next-cover-text.spec.ts` at 1440 × 900 (±0.5 px): the back's ground 45 × 23.19 at 422.42, 333.98 in ink
      16 % / on-ink 24 %, the caret 1.5 × 16 at 421.39, 335.81 in the text's colour; `Title typed` after six Shift ←:
      `y 2026` ground 99.36 × 29.09 at 1037.8, 535.66; `Spine typed` after six Shift ←: pinned as read (the spine
      draws no pick of its own: its words are typed in the field over the front); a paint probe of the ground.
- **Browser check:** `#/full/cover-editor` → `Back text typed, words picked`, `Dark colour: text typed, words picked`;
  `Title typed` + Shift ←.
