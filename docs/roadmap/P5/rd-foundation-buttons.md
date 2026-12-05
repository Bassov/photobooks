# rd-foundation-buttons

Tag: lite
Milestone: P5
Title: Bug: /next-roadmap-item rd-foundation-buttons
Status: done

## Scope

Redesign program stage `rd-foundation`, item F2 (Owner 2026-12-05): the components page frame and the first components of the new kit, kit only, new tree `uikit/next/` only. Design: the Studio hand-offs `rd-foundation` and `rd-foundation-1`, the Designer specs `rd-foundation` (sections 3, 4, 5, 7) and `rd-foundation-1` (the F2 lines). Owner decisions D8 (no interface size) and D10 (no Walkthrough in phase K).

- [x] The kit root holds the container line `container: kit / inline-size`; the bar has three entries (Screens, Components, Archive): no Walkthrough entry and no `#/guide` link
- [x] The components page `#/components`: a 150 px side list (groups and rows from the cards' own files), cards of `sections/` collected by `import.meta.glob` on a 12-column grid; a side row scrolls to its card and is current while that card is the first in view; under 1100 (`@container kit`) no side list and every card one column; every card `overflow-x: auto`; a state matrix has even columns `minmax(auto, 1fr)` at 1100 and wider and `fit-content(110px) repeat(n, auto)`, gap 14, `space-between` under 1100
- [x] One icon module (Studio `I` and `I2`); components `Button` (forms command, main, loss, field, bar; sizes 48, 34, 32, 28, 22; busy), `Spinner`, `IconButton` (34, 32; tooltip built in), `Tooltip`, `Link` (and quiet: hover, disabled, focus radius 3), `Kbd` (and `Keys`), `Rule`, each in `uikit/next/src/ui/<Name>/` with the `pk-` prefix, states forced by `data-force`
- [x] Cards, one file each: Buttons, Sizes, Icon buttons, Links keys rules labels
- [x] `e2e/kit-next-buttons.spec.ts`: computed values of every Button form, IconButton, Link, Kbd, Rule, Spinner at rest and in the real state (pointer hover, Tab focus, mouse down, disabled, pending) equal the spec, the forced specimen equals the real state, no focus ring after a click; matrix columns at 1440, 1280, 1024; cards one column and no side list at 1024; no page-level sideways scroll at 1440×900, 1280×800, 1024×768; `e2e/kit-next-tree.spec.ts` expects the three bar entries
- **Browser check:** `/uikit/next/#/components` at 1440 and 1024: side list and cards, the Buttons matrix, hover / Tab / press on the specimens, the tooltip on an icon button
- **Done when:** the two e2e specs above green, `pnpm uikit:build && pnpm uikit:qa:quick` green, `uikit/src/**` and `uikit/scripts/qa.mjs` untouched, no Tailwind / cva / lucide in the new tree

## Done

The Links card's labels line (a label beside a field, a label above one) needs `Field` and `TextField`: it lands with the fields item (F4); the card holds a disabled link instead, so the Link's disabled state stands on the page.
