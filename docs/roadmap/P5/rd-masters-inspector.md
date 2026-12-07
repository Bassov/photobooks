# rd-masters-inspector

Tag: feature
Milestone: P5
Title: Bug: /next-roadmap-item rd-masters-inspector
Status: done

## Scope

Redesign program stage `rd-masters`, item M9 (Owner 2026-12-05; after M8 #913, D9 `Inspector`, D12 `GridSection`): the panel of a master being edited, kit only, new tree `uikit/next/` only. Design: the Studio hand-off `rd-masters` 4.4 (`10`, `10b`) and the Designer spec `rd-masters` (§3 `MasterInspector`, §4.4, §5 `parent-spreads`, §6 M9, §7 M9). Owner decisions D8 (no interface size), D9 and D10 (D10.11: ordinary behaviour is decided here). rd-design's `DesignSurface`, its demo, `Inspector`, `GridSection`, `TextSection` and `TextFrame` are read only (rendered or wrapped as they are); the Frame tool off and a new master are M10, a master's texts M11.

- [x] `MasterInspector`: header 65.9 (`Master A`, `Default, used on 11 spreads`); `Name` 77 (field 268 × 28); `Grid` 336.2 (no `From master` / `Custom`; Columns, Rows, Gutter, Row gap, Margins Top, Bottom, Inside, Outside, `Same on all sides`); `Page numbers` 131.1 (`Show on this master`, the note `In the outer corners, as 1, 2, 3`, the link `Change in Book settings`), 101.1 with the switch off (`Its spreads print no page numbers`, no link)
- [x] Master B's numbers: Columns 6, Rows 3, Gutter 5, Row gap 5; Top 76, Bottom 18, Inside 18, Outside 18; `Same on all sides` off; its page numbers off
- [x] Live grid: a change of the grid redraws the master on the table, its picture in the Masters row and the spreads that take it; the Name field renames it (the header's second line, the row)
- [x] The page-number switch: off hides the `#` chips of the master, its picture and its spreads
- [x] The scenario ME09 `Page numbers switched off`; ME01 and ME02 show the panel
- [x] `e2e/kit-next-masters-inspector.spec.ts`
- **Browser check:** `/uikit/next/#/full/parent-spreads?scenario=Master%20A` at 1440 × 900: the panel right of the table reads `Master A` `Default, used on 11 spreads`, sections 77, 336.2, 131.1 tall; Columns 6 → 4 redraws the master's grid on the table; `Done` shows the row picture of A and pages 3–4 with four columns; the switch off hides the `#` chips and the section is 101.1 tall; ME02 reads B's numbers
- **Done when:** `e2e/kit-next-masters-inspector.spec.ts` green at 1440 × 900 (±0.5 px): header 65.9, sections 77, 336.2, 131.1 (101.1 off), B's numbers, the Columns change checked by paint in the row picture and a taking spread, the switch hides the chips (paint); every `kit-next-masters-*`, `kit-next-pages`, `kit-next-index` and `kit-next-design-*` spec green; `pnpm uikit:build && pnpm uikit:qa:quick` green; `uikit/src/**` untouched
