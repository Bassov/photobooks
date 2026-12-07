# rd-foundation-kit-cards

Tag: lite
Milestone: P5
Title: Bug: /next-roadmap-item rd-foundation-kit-cards
Status: done

## Scope

Redesign program stage `rd-foundation`, cfix round 51 (Designer parity 2026-12-07, NOT PASS; Musts M169, M171, M172, M173): kit only, new tree `uikit/next/` only. Design: the Studio hand-offs `rd-foundation` and `rd-foundation-1` (rd-foundation-1 wins), Studio `kit.css` and screens 18, 22, 23. Owner decisions D8, D9, D10 / D10.11. M166–M168 and M170 are neighbour Round 51 items, not here.

- [ ] M169: a kit bar entry under the pointer is `--tint` with its words `--ink` (Studio `kit.css` 811), live on "Screens" and in the card "In the bar and at a page's end"
- [ ] M171: card Typefaces: each column but the last ends with a hairline, lines 16.5 apart, rows 70.09, card 128.09 tall
- [ ] M172: "A popover with words" stands 264 × 87.14, its words on two lines (not squeezed to its cell)
- [ ] M173: Credits photograph rows: the book's front cover 44 wide at its own shape (33 / 44 / 58.66), radius 2, clear of the hairlines, rows 52 (59.66 for an upright cover); typeface rows: name box 7.45 and second line 32.04 under the row's top, as Studio
- **Browser check:** `/uikit/next/#/components` at 1440 × 900: pointer on "Screens" turns its words ink on the tint; Typefaces card with hairlines under the first two columns; the popover with words on two lines. `/uikit/next/#/credits`: each series row shows its book's cover (landscape, square or upright)
- **Done when:** new `e2e/kit-next-rd-foundation-kit-cards.spec.ts` green (geometry ≤ 0.5 px, colours exact, ink / hairline / cover checked by paint); `e2e/kit-next-pages.spec.ts` credits pin follows the covers; `pnpm uikit:build && pnpm uikit:qa:quick` green; `uikit/src/**`, `src/**` untouched
