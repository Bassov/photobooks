# rd-cover-font-opening

Tag: feature
Milestone: P5
Title: Bug: /next-roadmap-item rd-cover-font-opening
Status: done

## Scope

Redesign program stage `rd-cover`, item C20 (Owner 2026-12-05): the whole book of a book whose added title font did not load, in the new kit, kit only, new tree `uikit/next/` only; last of the font chain C16 → C17 → C18 → C19 → C20. Design: the Studio hand-offs `rd-cover`, `rd-cover-1` (4.5) and `rd-cover-3` (4.1–4.3), and the Designer specs `rd-cover-3` (§3.1, 4.10.1, §6 C20, §7 C20; it wins), `rd-cover-1` (4.9.5, 4.9.6, §6 "C20:" after its first sentence, §7 C20), `rd-cover` (§2, §3 last row as amended) and `rd-cover-2`. Owner decisions D8 (no interface size), D9 (no Cyrillic in the new faces), D10. After C19 `rd-cover-font-missing`, C4 `rd-cover-no-photo`, B13 `rd-book-missing-frames`, F6 `Toast`. The short note under 248 px and the note's tooltip are C22.

- [x] `cover/demo/coverNote.ts` picks the Cover cell's one note: the title's font did not load → ▲ `font missing` (any design, any photo state); else the photo's ▲ `missing` / `no photo` / none as C4
- [x] the Cover cell (`FlatplanCell`): `Cover` 134–165, the note 177–256 (triangle 11 × 11, 4 px, `font missing` 11 / 400 ink); name `Cover, font missing` (`, no photo` / `, photo missing` after it), described by `The title font Lato did not load`; the photo's note back when the font is mended or another font picked
- [x] the opening toast (`demo/fontWords.ts`): `The title font Lato did not load` / `The cover’s title is set in Schibsted Grotesk until the file is added again.`, the triangle, `role="alert"`, 380 wide, `Show` → the Cover with the Title font list open and focus on the title's row, the toast gone; back on the whole book no second toast; with missing photos both toasts stand, the photos' above
- [x] scenarios CV34 `Book opens: the title font did not load`, CV35 `Whole book: font missing`, CV47 `Whole book: font missing, no photo`, CV48 `Whole book: font missing, photo missing`
- [x] `e2e/kit-next-cover-rd-cover-font-opening.spec.ts`
- **Browser check:** `/uikit/next/#/full/cover-editor?scenario=Book%20opens%3A%20the%20title%20font%20did%20not%20load` at 1440 × 900: the two-line toast with the triangle and `Show`, the Cover cell `Cover` ▲ `font missing`; `Show` → the Cover screen, the Title font list open, focus on `Lato`; `Whole book` → no toast
- **Done when:** `e2e/kit-next-cover-rd-cover-font-opening.spec.ts` green (CV34, CV35, CV47, CV48 with the Spec's C20 numbers ±0.5 px, live mending and another font, the `coverNote` table, one paint check that the note's triangle shows); `kit-next-cover-*.spec.ts`, `kit-next-book-*.spec.ts` and `kit-next-pages.spec.ts` green; `pnpm uikit:build && pnpm uikit:qa:quick` green; `uikit/src/**` untouched
