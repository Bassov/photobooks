## Implementation

- [x] 1. `cover.ts` `FONTS` and `Cover.font`; `CoverFace` sets the title in it; `coverContext.ts`; `Flatplan` reads it (e2e: picks repaint the Cover cell)
- [x] 2. `CoverBar` (pager, rules, `Title font`, `Design`, `Colour` groups with roving focus) (e2e: CV01 bar, groups, Tab / ← →)
- [x] 3. `FontButton` and `FontList` (popover over the bar, left-edge rule, search, sections, rows, inert add row) (e2e: CV02, keyboard)
- [x] 4. `CoverDemo` holds the cover, renders the bar in the table, hands the note to the bar; scenario CV02
- [x] 5. `e2e/kit-next-cover-bar.spec.ts` (8 tests green; all 522 `e2e/kit-next*` green)

## Manual test scenarios

1. CV01 `Cover`: the bar under the cover; pick `Cloth with a photo`, then the near-black colour: the faces and the four designs redraw; `Whole book`: the Cover cell is dark.
2. CV02 `Title font list`: the list above the bar, clear of the spine's note; `Lora` sets the title; Esc closes, focus on the button.

- problem (harness): `pnpm agent manual-qa` cannot drive the kit; both scenarios time out on the prod welcome screen's `start-session` (header intercepts). Not a product failure.
- OK (e2e): scenario 1 in `kit-next-cover-bar.spec.ts` "a design or a colour picked repaints the three faces and the Cover cell"; scenario 2 in "CV02: the font list stands 10 px above the bar…", "CV02: a font picked by a click…", "keyboard: Enter opens the list…"; paint check of the bar and the open list; `uikit:qa:quick` 63/63.
