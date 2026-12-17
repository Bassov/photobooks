## Decisions

1. Steps: Style, Align one op each. One stay in the panel field, an Insert, and `From photo` (`setTextLive` +
   `setTextAnchor`) are each one step: their ops share one history key. A part into a static text sends
   `setTextLive(true)` first under that key; with no photo frame it cannot go live, so the part is dropped.
2. Insert while typed in on the page goes through the unseen `.pk-typing-field` (`setRangeText` + `input`, as P27c's
   paste), under the stay's key; else at the end.
3. `fromPhotos`: non-text frames, left page first (`x < trim width`), rows within 1 % of trim height, then x.
4. UI: the kit section carries its tokens and primitives; no new token. Skill `ui-review` before push.

## Touch-set & Test Plan

| File                                                |
| --------------------------------------------------- |
| `src/polka/editor/design/text/TextPanel.tsx`        |
| `src/polka/editor/design/text/TextPanel.test.tsx`   |
| `src/polka/editor/design/text/fromPhoto.ts`         |
| `src/polka/editor/design/text/fromPhoto.test.ts`    |
| `src/polka/editor/design/panel/slots/Text.tsx`      |
| `src/polka/editor/design/panel/slots/slots.test.ts` |
| `e2e/polka-design-text-panel.spec.ts`               |
| `docs/roadmap/P5/polka-text-panel.md`               |
| `docs/roadmap.md`                                   |

- Reuse: kit `TextSection`, `useHidden`, `partChar`; `textModel`; `state/typing`; core `pageLabel`.
- Tests: unit (ops, one step each, rows, `—`, hidden); e2e empty / happy / interact vs kit rects ≤ 0.5 px, paint,
  `Spread` in the PDF.
