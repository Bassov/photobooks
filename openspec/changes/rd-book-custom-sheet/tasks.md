## Implementation

- [x] 1. `useSheet`: `custom` (held / start), no pressed tile, `savedFrames`, tie after save (`held.own` / own state), `tied` + `templates` returned — unit `custom.test.ts` "Save as template on a Custom spread".
- [x] 2. `LayoutsSheet`: the Custom line (`.pk-lsheet-own` picture, `.pk-lsheet-ownname`, button at the right) — e2e `Layouts sheet, custom`.
- [x] 3. `BookDemo` / `SheetDemo`: tie state, bar tile named after the template (renames follow), no `layout-gone` toast while tied, tie ends on leaving Arrange — e2e scenario 11 + `#/demo` walk.
- [x] 4. Scenario 11 `Layouts sheet, custom` (`10-custom-sheet.ts`).

## Manual test scenarios

1. `#/full/layouts-shuffle` scenario `Layouts sheet, custom`: no tile pressed on All / My templates; line shows Custom picture, `Custom` / `10 frames`, button at the right; `Save as template` → `Template 3` pressed and open for typing, bar's first tile `Template 3`, paper unchanged, no toast.
2. `#/demo` Spread: draw frames in Design, Arrange, `All layouts`, `Save as template` → bar tile renamed, no toast.
