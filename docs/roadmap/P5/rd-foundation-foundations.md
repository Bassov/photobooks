# rd-foundation-foundations

Tag: lite
Milestone: P5
Title: Bug: /next-roadmap-item rd-foundation-foundations
Status: done

## Scope

Redesign program stage `rd-foundation`, item F9 (Owner 2026-12-05): the Foundations group of the new kit's components page, kit only, new tree `uikit/next/` only. Design: the Studio hand-offs `rd-foundation` and `rd-foundation-1` (mock-up `18-kit-foundations`), the Designer specs `rd-foundation` (sections 1, 5, 7) and `rd-foundation-1` (1.4). Owner decisions D8 (no interface size), D9 (no Cyrillic in the new typefaces) and D10.

- [x] Cards, one file each with its own CSS, side rows Colour, Type, Shape and shadow, Mark, Typefaces: Colour (100, span 7: the Studio's twenty swatches, each naming its token and the value read from `:root`), Type (110, span 5: the type roles of `styles/type.css`, labels read from computed style, the Newsreader book-page line), Shape and shadow (120, span 7: radii from the `--r-*` tokens and the 4 px literal, cards on the four shadow tokens), Mark (130, span 5: the three wordmarks of `public/mark/`, the 48 / 32 / 16 px favicons copied into `public/identity/`), Typefaces (140, span 12: the three faces with the Studio's facts, three columns, one column under 1100)
- [x] `e2e/kit-next-foundations.spec.ts`: Foundations side rows and `#/components/<id>` scroll to the cards; spans 7 / 5 / 7 / 5 / 12; every swatch's computed ground equals its token and its painted centre equals the token over the card (clipped screenshot); type specimens' size / weight / line-height equal the roles (pinned and against the class); radii and shadows equal their tokens, shadows painted; mark images load and are painted; the three webfonts loaded and the specimens render in them; typeface facts three columns at 1440, one at 1024; cards one column at 1024; nothing spills and no page-level sideways scroll at 1440×900, 1280×800, 1024×768
- **Browser check:** `/uikit/next/#/components/colour` at 1440 and 1024: the five cards, the side rows scroll to them, the typeface facts in one column at 1024
- **Done when:** `e2e/kit-next-foundations.spec.ts` and `e2e/kit-next-tree.spec.ts` green, `pnpm uikit:build && pnpm uikit:qa:quick` green, `uikit/src/**`, `uikit/scripts/qa.mjs` and the shared components-page files untouched, no Tailwind / cva / lucide in the new tree
