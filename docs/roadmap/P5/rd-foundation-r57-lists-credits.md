# rd-foundation-r57-lists-credits

Tag: lite
Milestone: P5
Title: Bug: /next-roadmap-item rd-foundation-r57-lists-credits
Status: done

## Scope

Redesign program stage `rd-foundation`, round 57 (Designer parity p2 2026-12-07, NOT PASS), kit only, new tree `uikit/next/` only. Musts M190–M193 of `shared/design/rd-foundation-parity.md`; design: Studio hand-offs `rd-foundation.md` / `rd-foundation-1.md`, mock-ups `21`, `22`, `23`. Owner decisions D8, D9, D10 / D10.11 and the p2 `Decided:` lines stand.

- [x] M190: the chevron of a list row under the pointer (Lists card, "Generic copy") is `--ink` rgb(18,19,17), not `--ink-2`
- [x] M191: Credits photograph rows are named by the book whose cover they show (`Japan, in the rain`, `Ruby`, `Utah, by Beetle`, `Tyrol, March`, `Iceland, ring road`, `October`, `Dublin, on foot`)
- [x] M192: the Credits note under a list stands 14 px under the list (not 10)
- [x] M193: Components card "Popover and tooltip": "Book settings" stands 14 px under the "Word only" cell (not 30); other cards using `.pk-line + .pk-line` do not move
- **Browser check:** `/uikit/next/` Components page: hover a row in the Lists card, the chevron is ink; the Popover card's second line sits 14 px under the first; Credits page rows read the book names, the note sits 14 px under its list
- **Done when:** `e2e/kit-next-foundation-r57.spec.ts` checks the four Musts at 1440 × 900 (chevron computed rgb(18,19,17) plus a paint probe darker than ink-2; seven names in order; note gap 14 ±0.5; popover gap 14 ±0.5); moved pins in `e2e/kit-next-rd-foundation-kit-cards.spec.ts` / `e2e/kit-next-start-shell.spec.ts` updated; `pnpm uikit:build && pnpm uikit:qa:quick` green; `uikit/src/**` untouched
