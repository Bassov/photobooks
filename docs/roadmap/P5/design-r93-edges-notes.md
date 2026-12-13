# design-r93-edges-notes

Tag: lite
Milestone: P5
Title: Bug: /next-roadmap-item design-r93-edges-notes
Status: done

## Scope

Round 93 M280 = Studio hand-off `switch-accept` C5: on 23 of the 38 kit feature pages with Edges, the Edges items stretch to the height of the taller Keys column (`.pk-pg-edges` is a grid with no `align-content`, inside a row stretched by the Notes grid); `spread-list-panel` items stood 79 / 79 / 61 px for one or two lines of 18. Mock-up `16`: each item as tall as its lines, the list starts at the top, 5 px between items.

- [x] `uikit/src/kit/PageParts.css`: `.pk-pg-edges` gets `align-content: start` (gap 5 px stays)
- [x] e2e `e2e/kit-next-pages-edges.spec.ts`: every feature page with Edges, each item height = its painted line count × 18 (±1), gaps 5 px (±0.5), first item at its row label's top; `spread-list-panel` by name (3 items, Keys column taller)
- **Browser check:** `/uikit/#/feature/spread-list-panel` at 1440 × 900, Notes open: Edges items 18 / 36 px tall, 5 px apart, from the top of the row
- **Done when:** the e2e above passes on every feature page with Edges and `spread-list-panel`
- **Hard nos:** no edits to product `src/**`, demo registries (pages.json, pages.tsx, qa.mjs), `uikit/src/ui/**`, `icons.ts`, `styles/**`, other Round 93 lanes; no interface-size checks (D8)
- **UI kit:** `uikit/src/kit/PageParts.css` (kit-only)
