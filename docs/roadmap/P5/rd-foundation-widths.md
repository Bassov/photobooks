# rd-foundation-widths

Tag: lite
Milestone: P5
Title: Bug: /next-roadmap-item rd-foundation-widths
Status: done

## Scope

Redesign program stage `rd-foundation`, item F15 (last of the stage; Owner 2026-12-05): the new kit's own shell at every width, kit only, new tree `uikit/next/` only. Design: the Designer spec `rd-foundation-1` section 5 line "F15 kit-next-widths" and section 6 F15, with the narrow rules of its sections 1–4 (cards one column and no side list under 1100, card `overflow-x: auto`, the bar under 720). Owner decisions D8 (no interface size), D9 (no Cyrillic in the new typefaces), D10.

- [x] `e2e/kit-next-widths.spec.ts`: a table of pages × widths with one helper; pages index, nothing matches (15b), `kit-sample` feature, screen and full view, a not-built page, an unknown slug, the five groups of Components, Credits; widths 1440, 1280, 1100, 1099, 1024, 720, 719, 390, 360; each width checks that the page does not scroll sideways, that nothing lies outside the window except inside a box that clips or scrolls (an absolutely placed box counts as clipped only by its containing block and above), and that the bar's children do not overlap; a comment at the top tells the stage widths items (N8, T10, B20, C15, D22, M16, H11) to add rows only
- [x] Fix what fails in the kit's own shell and foundation components; failures in a stage tree are listed in the PR for that stage's widths item
- **Browser check:** `/uikit/next/#/components` at 360: no sideways page scroll; the Choices card scrolls inside
- **Done when:** `e2e/kit-next-widths.spec.ts` green at all nine widths; `e2e/kit-next-pages.spec.ts`, `e2e/kit-next-buttons.spec.ts`, `e2e/kit-next-index.spec.ts` green; `pnpm uikit:build && pnpm uikit:qa:quick` green; `uikit/src/**` and `uikit/scripts/qa.mjs` untouched
