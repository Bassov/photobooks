## Decisions

1. `PaperBox` `side` → `data-side` on `.pk-spread`; name `Page <pages>` (Spec 3.6 words). CSS, only
   `[data-side]` rules: `aspect-ratio: 280 / 210` (one page, half the spread), `overflow: hidden`, gutter
   `right` `left: -8%; width: 16%`, `left` `left: 92%; width: 16%`.
   The box keeps `container-type`; drawing a spread at 200 % inside is KS2's demo.
2. `OnTable` `side`: `placeIn` unchanged (the spread's box, even-pixel rule); the paper gets
   `width: W / 2`, `left + W / 2` for `right`. Frames, children and the quiet `+` are measured from that
   page box by the present code.
3. `ui/Toolbar` `LayoutThumb` `page?: boolean` → `data-page` (`""`); `.pk-lay[data-page] { width: 43px; }`,
   `::after { content: none; }`. `book/LayoutThumb` passes `page`.
4. No door line. N/A:
   security, workers.

## Touch-set & Test Plan

| File                                             | Why                          |
| ------------------------------------------------ | ---------------------------- |
| `uikit/src/book/SpreadPaper/PaperBox.tsx`        | `side`                       |
| `uikit/src/book/SpreadPaper/SpreadPaper.css`     | page box, cut fold           |
| `uikit/src/book/SpreadPaper/PaperBox.test.ts`    | side right / left, default   |
| `uikit/src/book/SpreadOnTable/OnTable.tsx`       | half paper                   |
| `uikit/src/book/SpreadOnTable/OnTable.test.ts`   | right / left / none geometry |
| `uikit/src/ui/Toolbar/Toolbar.tsx`               | thumb `page`                 |
| `uikit/src/ui/Toolbar/Toolbar.css`               | 43 wide, no fold line        |
| `uikit/src/book/LayoutThumb/LayoutThumb.tsx`     | passes `page`                |
| `uikit/src/book/LayoutThumb/LayoutThumb.test.ts` | thumb page / default         |
| `docs/roadmap/P5/polka-kit-single-paper.md`      | item                         |

- Reuse: `PaperBox`, `OnTable`, `placeIn`, `ToggleButton`.
- Tests: component tests with the CSS loaded as text into the document (computed `left`, `width`,
  `aspect-ratio`; the `::after` rule's `content`). e2e: the existing kit spread / thumb specs unedited.
