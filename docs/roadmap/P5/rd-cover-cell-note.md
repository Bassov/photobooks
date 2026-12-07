# rd-cover-cell-note

Tag: feature
Milestone: P5
Title: Bug: /next-roadmap-item rd-cover-cell-note
Status: done

## Scope

Redesign program stage `rd-cover`, item C22 (Owner 2026-12-05): the Cover cell's font note in a narrow cell and its tooltip, in the new kit, kit only, new tree `uikit/next/` only. Design: the Studio hand-offs `rd-cover`, `rd-cover-1`, `rd-cover-3` (4.2, 4.3) and the Designer specs `rd-cover-3` (§3.2, 4.10.2, 4.10.3, §5 CV49/CV50, §6 C22, §7 C22, §8; it wins), `rd-cover-1`, `rd-cover` (§2, §3 last row as amended) and `rd-cover-2`. Owner decisions D8 (no interface size), D9 (no Cyrillic in the new faces), D10. After C20 `rd-cover-font-opening`, F8 `Tooltip`, B4 the cell's focus.

- [ ] `cover/demo/coverNote.ts`: `NOTE_NARROW = 248`; in a cell narrower than that the font's note is ▲ `font`; the name, the description and the photo's notes never shorten
- [ ] the Cover cell (`FlatplanCell`) watches its own width (`ResizeObserver`, first value before paint): window 1350 → `font missing`, 1349 → `font`, 1024 → `font`, 880 → `font missing`
- [ ] the note's tooltip (the kit's `Tooltip` as it is, `placement="bottom"`, 12 px under the note): `The title font Lato did not load`, 194 × 28, centred on the note; by the pointer over the note's width and the row's 24 px after 300 ms; at once with the cell's keyboard focus; closes on leave, press, Esc (focus stays), blur and scroll; none on the paper, on `Cover`, for `no photo` or ▲ `missing`
- [ ] scenarios CV49 `Whole book, narrow cell` (1280 × 800), CV50 `Cover note under the pointer`
- [ ] `e2e/kit-next-cover-rd-cover-cell-note.spec.ts`
- **Browser check:** `/uikit/next/#/full/cover-editor?scenario=Cover%20note%20under%20the%20pointer` at 1440 × 900: the Cover cell lifted, `Cover` ▲ `font missing`, the ink tooltip `The title font Lato did not load` under the note; `Whole book, narrow cell`: ▲ `font`, Tab to the cell → the tooltip at once
- **Done when:** `e2e/kit-next-cover-rd-cover-cell-note.spec.ts` green with the Spec's C22 numbers ±0.5 px (CV49 cell 234, `Cover` 118–149, note 161–197; CV18 at 1280 × 800 ▲ `missing` 161–216, `no photo` 161–207; CV50 tooltip 194 × 28, 5.5 px under the label row, centred on the note, x 138.5), the window widths, the pointer's 250 / 350 ms, focus, Esc, Enter; one paint check that the tooltip shows over the cell and one that the short note is not clipped; `kit-next-cover-*.spec.ts`, `kit-next-book-*.spec.ts` and `kit-next-pages.spec.ts` green; `pnpm uikit:build && pnpm uikit:qa:quick` green; `uikit/src/**` untouched
