# rd-foundation-field-labels

Tag: lite
Milestone: P5
Title: Bug: /next-roadmap-item rd-foundation-field-labels
Status: done

## Scope

Round 51 of the redesign stage `rd-foundation` (Designer parity 2026-12-07, Musts M167, M170) and Round 53
(`rd-settings` parity, M182). Kit only, new tree (`uikit/next/`).

- [x] M167: a label above a field (Book title, Bleed, Dedication, Columns, dialog Name) is 12 / 500 `--ink-2`, as
      Studio `.k-wf > label`; a label beside its field (Page size, Zoom, …) stays 12.5 / 400.
- [x] M167: the unit "mm" in a number field is 12 / 400 in the figures' face, 20 wide (Studio `.k-fld > u`).
- [x] M170: a disclosure row that is off keeps its summary `--ink-2`; only the head goes `--ink-3`.
- [x] M182: in a wrong number field with a unit (PS03 Largest page side) the unit ends 12 px before the triangle
      (mm 1166–1186, triangle 1198).
- [x] `e2e/kit-next-rd-foundation-field-labels.spec.ts` pins each Must (geometry ≤ 0.5 px, colours and weights
      exact, the off summary checked by paint).
- **Browser check:** `/uikit/next/#/components` cards Labels and messages, Links, Fields, Disclosure, Dialogs;
  `#/full/settings-print-shops?scenario=Wrong values`.
