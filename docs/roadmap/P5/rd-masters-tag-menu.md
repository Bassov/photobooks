# rd-masters-tag-menu

Tag: feature
Milestone: P5
Title: Bug: /next-roadmap-item rd-masters-tag-menu
Status: done

## Scope

Redesign program stage `rd-masters`, item M6 (Owner 2026-12-05; after M1 #864, M2 #870): a spread's master tag and its menu in the whole book in Design, kit only, new tree `uikit/next/` only. Design: the Studio hand-off `rd-masters` 4.2 (accepted `09`, new `47`) and the Designer spec `rd-masters` (§3 `MasterTagButton` states and `TagMenu`, §4.2 the tag, None, the kept items and the toast, §5 TG02–TG06, §6 M6, §7 M6). Owner decisions D8 (no interface size), D9 and D10 (D10.11: ordinary behaviour is decided here). F8 `Menu` and F6 `Toast` are used read only; `book/FlatplanCell` is not edited. `Edit master A` opening the master is M8; TG07 is M7.

- [ ] `MasterTagButton` states: under the pointer inset 1 px ink (`None` too, its word ink); with the keyboard's focus outline 2 px ink, offset 2; open inset 1.5 px ink
- [ ] `TagMenu` (F8 `Menu`): 208 wide, 6 px under the tag, right edges together; rows `A Default`, `B Chapter opener`, `None` with the tick on the spread's, a rule and `Edit master A` (135 tall); on a spread with no master the tick on `None`, no rule, no last row (96)
- [ ] A choice changes the spread's master; a spread with changed items keeps them as its own frames and the toast (F6) says `Pages 7–8 use master B. 2 changed items stay as the spread’s own` with `Undo`; with nothing changed nothing is said
- [ ] Keys: the menu opens on a click, Enter, Space or ↓; Tab from the focused spread goes to its tag, Shift Tab back; Esc closes the menu and focus is back on the tag; a click on the tag does not open the spread
- [ ] Scenarios TG02–TG06 (`masters/scenarios/master-tag/02-tag-menu.ts`); TG01's tags are live
- [ ] `e2e/kit-next-masters-tag-menu.spec.ts`
- **Browser check:** `/uikit/next/#/full/master-tag?scenario=Tag%20menu` at 1440 × 900: under pages 7–8's tag (inset 1.5 px ink) the menu 208 × 135 reads `A Default` ✓, `B Chapter opener`, `None`, a rule, `Edit master A`; choosing B shows the toast with `Undo`, which brings A back
- **Done when:** `e2e/kit-next-masters-tag-menu.spec.ts` green at 1440 × 900 (±0.5 px, colours exact): TG02 hover inset 1 px ink, focus outline 2 px offset 2 (the ring's pixels), TG03 menu 208 × 135, 6 px under, right edges together, open inset 1.5 px (its pixels), TG04 96 tall with the tick on `None`, TG05 no toast, TG06 the toast's sentence, the two items the spread's own, `Undo`; Tab from the spread reaches the tag, Esc returns focus; every `kit-next-masters-*` spec green; `pnpm uikit:build && pnpm uikit:qa:quick` green; `uikit/src/**` untouched
