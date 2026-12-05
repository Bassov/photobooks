# rd-start-library

Tag: lite
Milestone: P5
Title: Bug: /next-roadmap-item rd-start-library
Status: done

## Scope

Redesign program stage `rd-start`, item S2 (Owner 2026-12-05): the first run's two library states and its narrow rules in the new kit, kit only, new tree `uikit/next/` only. Design: the Studio hand-off `rd-start` (4.5 narrow, 4.6 folder not found; screen `01-start-allow`), the Designer spec `rd-start` (3, 4.1, 4.3 the first run's narrow rules, 5 A03 A04 A06 A07, 6 S2, 7 S2). Owner decisions D8 (no interface size), D9, D10 (D10.5, D10.11). Not here: books grid (S3), unsupported screen (S9), drop (S7).

- [ ] "Chrome asks again" (A03): `Steps one`, `Allow access to Polka` (folder icon) → Books, `Use another folder…` → "Library chosen" with `Albums`
- [ ] "Folder not found" (A04, hand-off 4.6): `Steps one`, yellow `Try again` (no icon) → Books, `SampleLine flush` with `Use another folder…`
- [ ] The first run's narrow rules by Start's own width (container queries on `start`): under 1000 the book on top (88 %, at most 620), words under it at the left, h1 `clamp(25px, 3.4cqw, 32px)`, scrolls inside; under 760 padding 8 20 28, h1 `clamp(25px, 7.2cqw, 32px)`, line 15, one print (33 % at −1 %, 58 %), bar 52
- [ ] Scenarios as files in `start/scenarios/open-save-project/`: A03 `Chrome asks again`, A04 `Folder not found`, A06 `880 wide` (A01 in a root 880 × 900), A07 `390 wide` (A02 in a root 390 × 844)
- [ ] `e2e/kit-next-start-library.spec.ts`
- **Browser check:** `/uikit/next/#/full/open-save-project?scenario=Chrome%20asks%20again`, `…Folder%20not%20found`, `…880%20wide`, `…390%20wide` at 1440 × 900: texts, the one step, the book on top and one print in the narrow roots, no sideways scroll
- **Done when:** `e2e/kit-next-start-library.spec.ts` green (A03: title y 326.66, button 208 × 40 at y 423.34, link y 485.34; A04 texts and boxes; A06 / A07: book on top, no sideways scroll, h1 size by the clamp, one print under 760, bar 52; sizes ≤ 0.5 px, colours exact; the narrow layout checked by paint once); existing `e2e/kit-next-*.spec.ts` green; `pnpm uikit:build && pnpm uikit:qa:quick` green; `uikit/src/**` and `uikit/scripts/qa.mjs` untouched
