# rd-cover-settings-size

Tag: feature
Milestone: P5
Title: Bug: /next-roadmap-item rd-cover-settings-size
Status: done

## Scope

Redesign program stage `rd-cover`, item C12 (Owner 2026-12-05): Book settings' size in the new kit, kit only, new tree `uikit/next/` only. Design: the Studio hand-off `rd-cover` (4.7 _Lists_, _A wrong number_; `36` figures 1 and 2; kit.css `.k-menu.is-measures`, `.k-fld.is-err`, `.k-msg`, `.k-pop .k-msg`) and the Designer spec `rd-cover` (§3 `SizeList`, Wrong number; §4.7; §5 BS03, BS04; §6 C12; §7 C12). Owner decisions D8 (no interface size), D9, D10. After C11, F13 `Select`, F4 `FieldMessage`. Pages and the shop stay for C13 and C14.

- [ ] `cover/SizeList/`: the `Page size` select's list 232 × 247 (A6, A5, A4, A3, Letter, Square 20, Square 30, each with its measure at the right in 12 px `--ink-2` written the way the book is turned, a rule, `Custom`; the tick on the current one); the named sizes' measures in `cover/demo/settings.ts`
- [ ] a named size fills W and H in the book's turn; a number typed into W or H makes the size `Custom` (also when it equals a named size); `Orientation` swaps W and H; a square size turns `Orientation` off
- [ ] a wrong number (not a whole 50 to 500 mm): the field's error state and the line `A page side is 50 to 500 mm` under the row (112 px in); the book keeps its last good size; Esc in the field brings it back and the popover stays open
- [ ] the top bar's size button follows the chosen size (`28 × 21 cm`, in cm, from W × H)
- [ ] scenarios BS03 `Page size list`, BS04 `A wrong number` (`cover/scenarios/book-settings/`)
- [ ] `e2e/kit-next-cover-settings-size.spec.ts`
- **Browser check:** `/uikit/next/#/full/book-settings?scenario=Page%20size%20list` at 1440 × 900: the list 232 × 247 under `Page size`, `29.7 × 21 cm` beside A4, the tick on `Custom`; pick A4: W 297, H 210, the top bar says `29.7 × 21 cm`; `?scenario=A%20wrong%20number`: W 620 with the error outline and the line under the row; Esc: W back to 280, the line gone
- **Done when:** `e2e/kit-next-cover-settings-size.spec.ts` green (every §6 C12 point and BS03, BS04 with spec numbers ±0.5 px; one paint check that the error line shows); `kit-next-cover-*.spec.ts` and `kit-next-frame-*.spec.ts` green; `pnpm uikit:build && pnpm uikit:qa:quick` green; `uikit/src/**` untouched
