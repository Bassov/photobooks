# rd-foundation-r63-range-wrap

Tag: lite
Milestone: P5
Title: Bug: /next-roadmap-item rd-foundation-r63-range-wrap
Status: done

## Scope

Redesign program stage `rd-foundation`, round 63 (Designer parity p4 2026-12-07, NOT PASS), kit only, new tree `uikit/next/` only. Musts M199–M201 of `shared/design/rd-foundation-parity.md`; design: Studio hand-offs `rd-foundation.md` / `rd-foundation-1.md` (every en dash between two digits in the chrome is wide, Studio `kit.js` `ranges()`, `.k-nd`). Owner decisions D8, D9, D10 / D10.11 stand.

- [x] M199: `ui/NumRange` wraps its parts in one `<span className="pk-nr">` when the text has a range, so the wide dash stays in the text run inside flex parents (`Pages 60–61` menu button); a text with no range stays a bare string
- [x] M200: the Credits page typeface facts (`Lato`: `Łukasz Dziedzic, 2010–2015; …`) draw the wide dash
- [x] M201: the screen page count next to "Features on this screen" (`.pk-pg-h2-n`) has letter-spacing 0
- **Browser check:** `/uikit/next/` Components page Menus card `Pages 60–61` button, Credits page `Lato` row, a `#/screen/<slug>` page heading count
- **Done when:** `e2e/kit-next-foundation-r63.spec.ts` at 1440 × 900: the `Pages 60–61` dash is inside `.pk-nr`, gaps to digits −0.23 ±0.3, button 129.7 ±0.5; Credits `Lato` facts dash 8.7 ±0.3, margin 1.15px, text 308.28 ±0.5 (plain 304 as in the Designer's probe; the brief's 307.28 is the Designer's width, ~1 px under this renderer's range width for a split run, as r61's Lists facts probe 206 vs 207.28); `.pk-pg-h2-n` letter-spacing normal/0, a one-digit count box 7 ±0.2; a Menu item without a range is a bare text node; `e2e/kit-next-foundation-r61.spec.ts` green unchanged; the NumRange callers' specs and changed specs green; `pnpm uikit:build && pnpm uikit:qa:quick` green; `uikit/src/**` untouched
