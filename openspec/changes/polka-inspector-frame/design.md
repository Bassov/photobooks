## Decisions

1. **Kit sections drawn in the product.** `FrameSection`, `CaptionSection`, `SeveralSections` are not opened by
   `kitDesign.ts`, and opening them needs the off-limits tree script. So, as P22b did, the panels draw the same
   `pk-insp-*` markup from `docs/design.md`'s kit primitives (`Section`, `NumberField`, `Select`, `Switch`,
   `TextField`, `Tooltip`, `Icon`, `NumRange`). `panel/panel.css` copies the kit's `Inspector.css` rules, on the
   tokens `--ink-2`, `--ink-3`, `--edge`, `--r-sm`, `--r-in`, `--tint-on`, `--font-mono`; the hover is
   `color-mix` of `--tint` (no raw colour).
2. **Slots read, panels draw.** Slots read the book, view and selection stores, and resolve frames in
   `frameValues.ts` (as `panelOf`). Panels take facts by props and dispatch book ops. A committed field is one
   step. The caption's history key is minted on focus.
3. **Test seam.** `panel/testing/panelTestApi.ts` sets `window.__polkaPanel.pick` (→ `setFrameSelection`). It is
   test-build only: imported behind the literal `VITE_TEST_FIXTURES` check, so the deploy build carries none (as
   `__polkaSpread`).

## Touch-set & Test Plan

- Files: | `src/polka/editor/design/panel/frameValues.ts` |, | `src/polka/editor/design/panel/frameValues.test.ts` |,
  | `src/polka/editor/design/panel/FramePanel.tsx` |, | `src/polka/editor/design/panel/FramePanel.test.tsx` |,
  | `src/polka/editor/design/panel/CaptionPanel.tsx` |, | `src/polka/editor/design/panel/CaptionPanel.test.tsx` |,
  | `src/polka/editor/design/panel/SeveralPanel.tsx` |, | `src/polka/editor/design/panel/SeveralPanel.test.tsx` |,
  | `src/polka/editor/design/panel/panel.css` |, | `src/polka/editor/design/panel/IconGroup.tsx` |,
  | `src/polka/editor/design/panel/IconGroup.test.tsx` |, | `src/polka/editor/design/panel/usePicked.ts` |,
  | `src/polka/editor/design/panel/testing/panelTestApi.test.ts` |, | `src/polka/editor/design/panel/testing/panelTestApi.ts` |,
  | `src/polka/editor/design/panel/slots/Frame.tsx` |, | `src/polka/editor/design/panel/slots/Caption.tsx` |,
  | `src/polka/editor/design/panel/slots/Several.tsx` |, | `src/polka/editor/design/panel/slots/slots.test.ts` |,
  | `e2e/polka-design-inspector.spec.ts` |, | `docs/roadmap/P5/polka-inspector-frame.md` |.
- Reuse: `frameArrange.ts`, `inspectorModel.alignState`, core `layerOf`, `frameStyleName`, `dispatchBookOp`.
- Tests: unit per file; e2e covers the empty (empty frame), happy (photo frame) and interact (X + Enter, Ctrl Z,
  Lock, several) cases; skill `ui-review` before push.
