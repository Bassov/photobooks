# rd-cover-no-photo

Tag: feature
Milestone: P5
Title: Bug: /next-roadmap-item rd-cover-no-photo
Status: done

## Scope

Redesign program stage `rd-cover`, item C4 (Owner 2026-12-05): the cover with no photo and with a missing photo file, in the new kit, kit only, new tree `uikit/next/` only. Design: the Studio hand-offs `rd-cover` (4.2, 4.6), `rd-cover-3` (4.1: the Cover cell's one note) and the Designer specs `rd-cover` (§2, §3 `CoverFace` and the cells' row, 4.2, 4.6, §5 CV03, CV09–CV12, CV18, §6 C4, §7 C4), `rd-cover-3` (3.1 `coverNote`, 4.10.1, §7: C4 builds the two photo notes) and `rd-cover-2` (the dark-cover rule: the bare place is always the light ground, so its marks stay ink). Owner decisions D8 (no interface size), D9 (no Cyrillic in the new faces), D10. After C3 `CoverBar` and B13 the missing mark. The `font missing` note stays C20.

- [x] bare faces per design: the photo's place takes the ground `rgb(238,240,236)` and 1 px ink 18 % inside (A the whole front, B the plate, D the part above the band; C has no place); the title of _Photo all over_ turns to ink
- [x] the words `Drop a photo` 11 / 1 `--ink-2`, centred, at 50 % (A), 38 % (B), 39 % (D) of the front, on the Cover screen only; never in _Type only_, in the bar's designs or in the cells
- [x] a missing file: the same ground with rd-book's triangle 18 px in the place's middle on the Cover screen (11 px in the Cover cell), no words; the bar's designs drawn bare
- [x] the Cover cell's one note by `coverNote` (`demo/coverNote.ts`): ▲ `missing` (name `Cover, photo missing`) or `no photo` (name `Cover, no photo`), never `no photo` for _Type only_
- [x] scenarios CV03 `No photo`, CV09 `File missing`, CV10 `Cloth with a photo, no photo`, CV11 `Title band, no photo`, CV12 `Type only`, CV18 `Whole book: cover with no photo`
- [x] `e2e/kit-next-cover-no-photo.spec.ts`
- **Browser check:** `/uikit/next/#/full/cover-editor?scenario=No%20photo` at 1440 × 900: the front is the light ground with `Drop a photo` in its middle and the title in ink; `Whole book` → the Cover cell reads `Cover` `no photo` under the bare front
- **Done when:** `e2e/kit-next-cover-no-photo.spec.ts` green with the Spec's numbers (±0.5 px) for every C4 check line and one paint check (clipped screenshot pixels) that the bare front shows its ground and the missing mark; `kit-next-cover-*.spec.ts`, `kit-next-book-*.spec.ts`, `kit-next-pages.spec.ts` green; `pnpm uikit:build && pnpm uikit:qa:quick` green; `uikit/src/**` untouched
