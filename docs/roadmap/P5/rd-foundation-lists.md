# rd-foundation-lists

Tag: lite
Milestone: P5
Title: Bug: /next-roadmap-item rd-foundation-lists
Status: done

## Scope

Redesign program stage `rd-foundation`, item F7 (Owner 2026-12-05): loading and empty states, lists and photo tiles of the new kit, kit only, new tree `uikit/next/` only. Design: the Studio hand-offs `rd-foundation` and `rd-foundation-1`, the Designer specs `rd-foundation` (sections 3, 4, 5, 7) and `rd-foundation-1` (F7: nothing changes). Owner decisions D8 (no interface size) and D10 (no Walkthrough in phase K).

- [x] Components `EmptyState` (title, text, one action), `Skeleton` (block, line h 9 r 3), `List` + `ListRow` (React Aria grid list, single selection: min-h 54, hairline below, name 14/600, facts 11.5 `--ink-2` 5 px under; hover `--fill` 12 px past each end; disabled `--ink-3`; selected 3 px ink bar 12 px left, 12 px in, r 2), `PhotoTiles` + `PhotoTile` (fixed height, the photo's width, r 2, `--shadow-contact`; hover up 3 px; selected 2 px ink outline 2 px away; placed opacity .38; arriving `--table`, no shadow; missing `--fill`, inset `--edge`, 14 px triangle), each in `uikit/next/src/ui/<Name>/` with the `pk-` prefix, states forced by `data-force`
- [x] Cards, one file each: Loading and empty (440, span 4), Lists (450, span 6), Photo tiles (460, span 6); sample photographs (salt-water, CC0) in `uikit/next/public/tiles/` with their credit lines
- [x] `e2e/kit-next-lists.spec.ts`: computed values at rest and in the real state (pointer hover, Tab focus, selected, disabled) equal the spec, the forced specimen equals the real state, no focus ring after a click; arrows move through list rows and tiles, Space / Enter selects; the missing tile's triangle is painted (clipped screenshot); cards one column at 1024; no page-level sideways scroll at 1440×900, 1280×800, 1024×768
- **Browser check:** `/uikit/next/#/components/lists` at 1440 and 1024: the three cards, hover / Tab / arrows / Space on the list rows and tiles
- **Done when:** `e2e/kit-next-lists.spec.ts` and `e2e/kit-next-tree.spec.ts` green, `pnpm uikit:build && pnpm uikit:qa:quick` green, `uikit/src/**` and `uikit/scripts/qa.mjs` untouched, no Tailwind / cva / lucide in the new tree

## Done

The Studio's Lists card draws no focus row, so the list row's keyboard ring is pinned in the real state only. The Loading and empty card adds a Skeleton specimen (a cover block and two lines, the shape of the library's loading book), which the Studio's card does not draw. The Photo tiles specimens stand 12 px apart, as the Studio's shot measures (kit.css says 18, which wraps the last tile at 1440). `e2e/kit-next-buttons.spec.ts` pinned "exactly F2's cards" and a page-wide specimen count; #758 scoped both to F2's own cards, so the cards added here leave it green on main.
