# rd-cover-settings-pages

Tag: feature
Milestone: P5
Title: Bug: /next-roadmap-item rd-cover-settings-pages
Status: done

## Scope

Redesign program stage `rd-cover`, item C13 (Owner 2026-12-05): Book settings' pages, endpapers and page numbers in the new kit, kit only, new tree `uikit/next/` only. Design: the Studio hand-off `rd-cover` (4.6 _Endpapers off_, 4.7 _Pages_, _Page numbers, Show off_, _A wrong number_ for `Start at`; `36` figures 2–4; kit.css `.k-step button.is-off`, `.k-r.is-offrow`, `.k-sw.is-off`, `.k-pop .k-msg`) and the Designer spec `rd-cover` (§4.6, §4.7; §5 BS05–BS07; §6 C13; §7 C13). Owner decisions D8 (no interface size), D9, D10. After C11, B3 `bookOps`, F6 `Toast`. The shop stays for C14.

- [ ] `Pages`: the stepper 20 to 120 in twos, the plus off at 120 and the minus at 20 (the sign at ink 22 %); more pages add empty spreads at the end of the whole book, fewer take the last ones; the top bar's pages follow
- [ ] fewer pages: the toast in its three forms (`2 spreads removed. Their N photos are back in the tray.`, `1 spread removed. Its N photos are back in the tray.`, `2 spreads removed.`) with `Undo`, which puts the spreads back
- [ ] `Endpapers` off: the two endpaper cells leave the whole book and the others close up in 240 ms; on again they come back with their photo (reduced motion: at once)
- [ ] `Page numbers`, `Show` off: Position, Start at, Format, Skip first page keep their values and are off (words `--ink-3`); `Start at` outside 1 to 999: the field's error state and the line `Start at a number from 1 to 999`; Esc brings the number back
- [ ] scenarios BS05 `120 pages, endpapers off`, BS06 `Pages taken away`, BS07 `Page numbers off` (`cover/scenarios/book-settings/`)
- [ ] `e2e/kit-next-cover-settings-pages.spec.ts`
- **Browser check:** `/uikit/next/#/full/book-settings?scenario=120%20pages%2C%20endpapers%20off` at 1440 × 900: `120` in the stepper, its plus at ink 22 %, no endpaper cells; `Endpapers` on: both cells come back with the photo; `?scenario=Pages%20taken%20away`: 22 pages, the toast `2 spreads removed. Their 4 photos are back in the tray.`, `Undo` → 26 pages; `?scenario=Page%20numbers%20off`: the four rows off with their values
- **Done when:** `e2e/kit-next-cover-settings-pages.spec.ts` green (every §6 C13 point and BS05–BS07 at 1440 × 900, ±0.5 px; the cells' leave/return checked by paint once); `kit-next-index`, `kit-next-pages`, `kit-next-cover-*` and `kit-next-book-*` specs green; `pnpm uikit:build && pnpm uikit:qa:quick` green; `uikit/src/**` untouched
