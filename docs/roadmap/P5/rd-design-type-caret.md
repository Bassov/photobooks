# rd-design-type-caret

Tag: feature
Milestone: P5
Title: Bug: /next-roadmap-item rd-design-type-caret
Status: done

## Scope

Redesign stage `rd-design`, item D28 (Designer Specs `rd-design-2` 1.4 and `rd-design-2-1` 1.1–1.4, §2, §3, §6 D28;
`rd-design-2-1` wins where they differ). Kit only, new tree (`uikit/next/`).

- [ ] A click on a typed-in text frame puts the caret at the nearest gap of the nearest line (`design/TextFrame/caretAt.ts`,
      `DesignTable` `onText(id, x, y)`); a live part is one character (its nearer end). Until D29 a drag and a double click
      on a typed-in frame only put the caret.
- [ ] The pick model `Typing { id; caret; from? }` and its keys: Shift ← →, ← → Home End with a pick, a character / Enter
      over a pick, Backspace / Delete over a pick, Esc (no clipboard, no Ctrl A: D29).
- [ ] The ground: `design/TextFrame/pickRows.ts`, one `.pk-text-pick` (`rgba(18, 19, 17, 0.16)`) per line after the lines'
      `<div>` of `.pk-text-frame-box[data-pick]`, measured with `PaperText`.
- [ ] Scenarios TX13–TX19 in `text-frames` and `parent-spreads` nn 12 `Item's words picked`.
- [ ] `e2e/kit-next-design-type-caret.spec.ts` pins `rd-design-2-1` §3's D28 list; D26/D27 specs and
      `kit-next-design-text.spec.ts` stay green.
- **Browser check:** 1440 × 900, `#/full/text-frames` TX01/TX11/TX13–TX19 and `#/full/parent-spreads` nn 12: clicks put the
  caret, grounds sit under the picked words, Shift ← → picks the full stop.
