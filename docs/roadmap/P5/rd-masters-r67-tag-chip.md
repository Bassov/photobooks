# rd-masters-r67-tag-chip

Tag: lite
Milestone: P5
Title: Bug: /next-roadmap-item rd-masters-r67-tag-chip
Status: done

## Scope

Redesign program stage `rd-masters`, round 67 (Designer parity 2026-12-08 12:03, NOT PASS; M219, M222), kit only, new tree `uikit/next/` only. The tag's menu draws its tick as the 13 × 13 icon in ink and sets the letter off from the name with a plain space (`A Default` 58, `B Chapter opener` 110); Studio `09` / board `47` draw the `✓` glyph, mono 11.5 / 400 rgb(91, 95, 89), 6.94 wide, and an em space (68 / 120). On `master-items` / Changed on this spread (`06e`) the inspector's Text field holds the page's words `Oahu, February 2026` where the mock-up has the live part's chip `Title` (39 × 19.5, ink 9 %, radius 4).

- [x] M219: `masters/TagMenu` composes its rows (`TagRow`): the word with an em space, the `✓` glyph in the row's mono key type at its right end (`data-checked`), named by the word with a plain space; `ui/Menu` untouched (its `checked` tick is the icon)
- [x] M222: `masters/demo/ChangedPanel` starts its Text field from the master's text frame (`textsOf`), so A's running head shows the chip `Title`; the page numbers keep the page's words; `Title` reads no photo, so the changed item's Text section has no `From photo` row (`06e`)
- [x] `e2e/kit-next-masters-r67-tag-chip.spec.ts` (1440 × 900): tick text `✓`, 11.5 / 400 rgb(91, 95, 89), mono, 6.94 wide; `A Default` 68, `B Chapter opener` 120; the chip `Title` 39 × 19.5, rgba(18, 19, 17, 0.09), radius 4, painted darker than the field beside it
- **Browser check:** `/uikit/next/#/full/master-tag?scenario=A spread with no master` at 1440 × 900: the `✓` on `None`, the words set apart; `#/full/master-items?scenario=Changed on this spread`: the Text field's chip `Title`
- **Done when:** the new spec and the masters specs (tag-menu, tags, override, changes-list, item-menu) green; `pnpm uikit:build && pnpm uikit:qa:quick` green; `uikit/src/**` untouched
