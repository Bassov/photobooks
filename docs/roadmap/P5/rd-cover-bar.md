# rd-cover-bar

Tag: feature
Milestone: P5
Title: Bug: /next-roadmap-item rd-cover-bar
Status: done

## Scope

Redesign program stage `rd-cover`, item C3 (Owner 2026-12-05): the Cover bar in the new kit, kit only, new tree `uikit/next/` only. Design: the Studio hand-off `rd-cover` (`11`, `coverBar`, `.k-fontbtn`, `.k-fonts`, `.k-font`) and the Designer spec `rd-cover` (§2, §3 `CoverBar`, `FontButton`, `FontList`, §4.8, §5 CV02, §6 C3, §7 C3), with the addenda `rd-cover-1` (the list's left edge is a rule, not a number; clean slots for C16–C20), `rd-cover-2` §6 (the dark-cover line). Owner decisions D8 (no interface size), D9, D10. After C2 `rd-cover-screen`, R1 `SpreadBar`, F4 `SearchField` `ListBox`.

- [x] `cover/CoverBar/` (927 × 48 under the cover: the pager `Cover`, then the labelled groups `Title font`, `Design` (four designs drawn small in the cover's colour), `Colour` (six swatches); the double ring on the current ones; ← → inside a group, one Tab stop a group)
- [x] `cover/FontButton/` and `cover/FontList/` (168 × 32 button; the list 240 wide, 10 px above the bar, its left edge the button's moved left until its right edge is 12 px before the spine's note: the search, `In this book`, `More fonts`, rows in their own face with the tick, the rule, `Add a font file…` drawn and inert); a font picked sets the title; Esc closes with focus back on the button
- [x] the cover's design, colour and title font are the Cover screen's state; a pick repaints the three faces and the whole book's Cover cell
- [x] scenario CV02 `Title font list`
- [x] `e2e/kit-next-cover-bar.spec.ts`
- **Browser check:** `/uikit/next/#/full/cover-editor?scenario=Cover` at 1440 × 900: the bar 927 × 48 at x 256.5 under the cover; `Schibsted Grotesk` opens the list 343 tall above the bar, clear of `Spine 13.2 mm for 26 pages`; `Lora` sets the title in Lora's face; the near-black swatch turns the cover and the four designs dark; `Whole book` shows the Cover cell in the new colour
- **Done when:** `e2e/kit-next-cover-bar.spec.ts` green (CV02 with the Spec's numbers, sizes ≤ 0.5 px, colours exact; the list's left edge by the rule from the spine's note; the near-black line of rd-cover-2; keyboard open, choose and Esc of the font list; one paint check of the bar and the open list); `e2e/kit-next-cover-screen.spec.ts`, `kit-next-cover-face.spec.ts` and every other `e2e/kit-next-*.spec.ts` green; `pnpm uikit:build && pnpm uikit:qa:quick` green; `uikit/src/**` untouched
