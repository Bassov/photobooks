## Implementation

- [x] 1. `useSheet`: `custom` (held / start), no pressed tile, `savedFrames`, tie after save (`held.own` / own state), `tied` + `templates` returned — unit `custom.test.ts` "Save as template on a Custom spread".
- [x] 2. `LayoutsSheet`: the Custom line (`.pk-lsheet-own` picture, `.pk-lsheet-ownname`, button at the right) — e2e `Layouts sheet, custom`.
- [x] 3. `BookDemo` / `SheetDemo`: tie state, bar tile named after the template (renames follow), no `layout-gone` toast while tied, tie ends on leaving Arrange — e2e scenario 11 + `#/demo` walk.
- [x] 4. Scenario 11 `Layouts sheet, custom` (`10-custom-sheet.ts`).

## Manual test scenarios

1. `#/full/layouts-shuffle` scenario `Layouts sheet, custom`: no tile pressed on All / My templates; line shows Custom picture, `Custom` / `10 frames`, button at the right; `Save as template` → `Template 3` pressed and open for typing, bar's first tile `Template 3`, paper unchanged, no toast.
2. `#/demo` Spread: draw frames in Design, Arrange, `All layouts`, `Save as template` → bar tile renamed, no toast.

- OK 1 — kit-only PR (`pnpm agent manual-qa` drives the prod editor, not the kit): walked by `e2e/kit-next-book-custom.spec.ts` `Layouts sheet, custom` at 1440×900 (6/6 passed, no console error).
- OK 2 — the same spec's `#/demo` walk (draw in Design → sheet → Save as template → `Template 3` on the bar, no toast).
- OK kit — `pnpm uikit:build && pnpm uikit:qa:quick`: 63 passed, 0 failed; `e2e/kit e2e/design-r e2e/cover-stage e2e/a5-fit`: 2593 passed; old sheet specs (layouts-bar, -sheet, -templates, -r68-sheet-ring) 20 passed unedited.
