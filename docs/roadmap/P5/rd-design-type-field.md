# rd-design-type-field

Tag: feature
Milestone: P5
Title: Bug: /next-roadmap-item rd-design-type-field
Status: done

## Scope

Redesign stage `rd-design`, item D30 (Designer Spec `rd-design-2-1` 1.6, §2 TX20, §3 D30 list, §6 D30; wins over
`rd-design-2` where they differ). Kit only, new tree (`uikit/next/`); builds on D28/D29's pick model.

- [x] Focus going into the Text field (`.pk-insp-area`) ends typing on the page (`setTyping(null)`, the frame stays
      selected): no caret and no ground on the page; `Insert`'s buttons end nothing.
- [x] Typing starting on the page takes the browser's selection out of the field.
- [x] The field's own pick (`Inspector.css`, Spec 1.6): `::selection` ink 16 %, a chip wholly inside the selection
      `data-picked` with its `::after` ground (on `selectionchange` while focused, off on blur).
- [x] Scenario TX20 `Field: a part picked` (`02-text-inspector.ts`, `fieldPick: [0, 1]` via `TextStart`).
- [x] Callers of the typing path (`DesignDemo`, `MasterSurface`, `FramePanel`): each fixed or unchanged with a reason
      in the PR body.
- [x] `e2e/kit-next-design-type-field.spec.ts` pins §3's D30 list; D26–D29 specs and `kit-next-design-text.spec.ts`
      stay green.
- **Browser check:** 1440 × 900, `#/full/text-frames` TX20: the field's edge 1.5 px ink, the `Caption` chip grounded
  56 × 22 at 8, 7 of the field, no caret and no ground on the page; TX13: a click in the field ends the page's pick.
