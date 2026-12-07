# rd-cover-font-missing

Tag: feature
Milestone: P5
Title: Bug: /next-roadmap-item rd-cover-font-missing
Status: done

## Scope

Redesign program stage `rd-cover`, item C19 (Owner 2026-12-05): a book whose added title font did not load, in the new kit, kit only, new tree `uikit/next/` only; fourth of the font chain C16 → C17 → C18 → C19 → C20. Design: the Studio hand-offs `rd-cover`, `rd-cover-1` (4.5; `.k-fontbtn.is-err`, `.k-font.is-miss`, `.k-fonterr`, `SAYS` `gone` / `unread`) and `rd-cover-3`, and the Designer specs `rd-cover-1` (§3 `FontButton` `wrong` and the unloaded row, 4.9.5, 4.9.6, §5 CV31–CV33, §6 C19, §7 C19), `rd-cover` (§2, §3 `FontButton` / `FontList`), `rd-cover-2`, `rd-cover-3` (the front with the title in the first built-in face). Owner decisions D8 (no interface size), D9 (no Cyrillic in the new faces), D10. After C18 `rd-cover-font-refused`, F8 `Tooltip`. The Cover cell's `font missing` note and the opening toast stay C20.

- [x] an added font's state `gone` / `unread` (`demo/fonts.ts`); `titleFace` gives the first built-in face (Schibsted Grotesk, the design's own weight) while the title's font is not loaded; nothing is fetched for it
- [x] `FontButton` `wrong`: inset 1.5 px ink closed and open, the 14 px triangle 128 px from the button's left, the caret at 148, name `Title font: Lato, did not load`
- [x] the unloaded row: the interface face, 17 px, weight 500; the 13 px triangle at 182 before the tick (205), at 205 without it; its tooltip the warning's first sentence; the triangle hidden from assistive technology
- [x] the standing foot: `WarnBlock` `role="note"` with `Lato-Regular.ttf was not found.` / `…could not be read.` + `The title is set in Schibsted Grotesk until the file is added again.`, the row described by it; a refused file's warning takes its place until the list closes
- [x] mending: the sample added makes the row whole and the title set in it, every mark gone; another font picked: button at rest, no foot, the row keeps its triangle without the tick
- [x] scenarios CV31 `Font did not load`, CV32 `Font did not load: the file cannot be read`, CV33 `Unloaded font that is not the title's`
- [x] `e2e/kit-next-cover-font-missing.spec.ts`
- **Browser check:** `/uikit/next/#/full/cover-editor?scenario=Font%20did%20not%20load` at 1440 × 900: the button `Lato` with the 1.5 px ink edge and the triangle before the caret; the list 467 tall with its bottom at 728, the row `Lato` in the interface face with the triangle and the tick, the foot `Lato-Regular.ttf was not found. The title is set in Schibsted Grotesk until the file is added again.`; the title in Schibsted Grotesk 600; `Add a font file…` with the sample → every mark gone, the title in Lato
- **Done when:** `e2e/kit-next-cover-font-missing.spec.ts` green (CV31–CV33 with the Spec's "C19:" numbers ±0.5 px, the tooltip, mending and another font live, one paint check that the triangle shows); `kit-next-cover-*.spec.ts` and `kit-next-pages.spec.ts` green; `pnpm uikit:build && pnpm uikit:qa:quick` green; `uikit/src/**` untouched
