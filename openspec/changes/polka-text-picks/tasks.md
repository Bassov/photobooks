## Implementation

- [x] 1. `text/usePicks.ts` (+ test): `pickPress` (click / Shift click / drag / double / triple, turned frames upright).
      Evidence: `usePicks.test.ts` (21 tests); e2e X4 stills, "triple click and a turned frame".
- [x] 2. `text/useTextTool.ts`: the typed frame's press and its `mousedown` count go to `pickPress`; hooks in
      `useSizeWhileTyping` (+ `useTextTool.test.ts`). Evidence: `useTextTool.test.ts` "hangs on the picks … and
      sizing while typing"; a press on the words keeps typing.
- [x] 3. `text/TypingField.tsx` + `usePicks.ts`: copy / cut as `{tag}`, a pasted `{tag}` as the part
      (+ `TypingField.test.tsx`). Evidence: `TypingField.test.tsx` clipboard test, `usePicks.test.ts` clipboard
      block; e2e X5.
- [x] 4. `text/TypingLayer.tsx`: the engine's turned frame tagged `data-turned` for the kit's upright reading.
      Evidence: `TypingLayer.test.tsx` `data-turned` toggle; e2e turned frame row metric.
- [x] 5. `text/useSizeWhileTyping.ts` (+ test): keys print nothing while a handle is held; Esc stays the size's.
      Evidence: `useSizeWhileTyping.test.ts` (7 tests); e2e X6 one step.
- [x] 6. `e2e/polka-design-text-picks.spec.ts`: X4, X5, X6. Evidence: 5 passed locally.

## Manual test scenarios

`pnpm agent manual-qa`: problem (harness entry, not reached): the welcome `<header>` intercepts the `start-session`
click (pre-existing, inherited from main). Each scenario is driven by the item's e2e instead:

1. Double click a word in a text frame in Design: the word's ground; triple click: the paragraph; drag over two lines.
   OK via `e2e/polka-design-text-picks.spec.ts` "X4" and "triple click and a turned frame" (grounds match the kit's,
   painted).
2. Copy a pick holding a live part; paste in another field: `{date}`. OK via the same spec's "X5" (real clipboard).
3. While typing, hold the S handle, type a letter, press Esc, let go: no letter, the size back, the caret still in.
   OK via the same spec's "X6 one step".

UI review (skill `ui-review`): pass, no findings — no new look or CSS (the kit's `TextMarks` and handles, matched to the
kit stills in a real browser); picks keep the field's keyboard path; the field stays labelled "Text".
