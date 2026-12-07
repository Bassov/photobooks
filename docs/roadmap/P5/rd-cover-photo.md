# rd-cover-photo

Tag: feature
Milestone: P5
Title: Bug: /next-roadmap-item rd-cover-photo
Status: done

## Scope

Redesign program stage `rd-cover`, item C7 (Owner 2026-12-05): the cover's photo selected on the Cover screen, in the new kit, kit only, new tree `uikit/next/` only. Design: the Studio hand-offs `rd-cover` (4.2, 4.3: `11d`), `rd-cover-2` (4.3, 4.4: `11j`) and the Designer specs `rd-cover` (§3 `CoverPhoto`, 4.2, 4.3, 4.8, §5 CV05–CV07, §6 C7, §7 C7) and `rd-cover-2` (§3 `CoverPhoto` light, `PhotoBar` `edge`, 4.10.1, 4.10.3, §5 CV46, §6 C7, §7 C7). Owner decisions D8 (no interface size), D9 (no Cyrillic in the new faces), D10. After C2, C21 tone, B8 crop, B9 Replace, R8 `PhotoBar`, F6 `Toast`.

- [x] `CoverPhoto`: a click on the front outside the title (or Tab to `Cover photo` and Enter) selects the photo: 2 px ink ring around the whole front, no handles; the frame's `PhotoBar` without `Caption` (308 × 36: `Zoom`, rule, `Rotate`, `Replace`, `Remove`) centred on the front, 12 px under its top; a click on the back, the spine, the table or Esc lets it go
- [x] `PhotoBar` gains two optional props, default = today's look: `caption` (false drops `Caption`) and `edge` (the 1 px `rgba(244,245,241,0.22)` edge before the bar's own shadow)
- [x] the crop: Zoom (one Undo step) then a drag (after 4 px) moves the photo inside its place; Rotate turns it a quarter; Replace picks a tray tile; Remove (or `Del`) leaves CV03's bare front and the toast `Photo removed from the cover` `Undo`, which restores it; each change is one step of the top bar's Undo
- [x] a missing photo selected: the ring and a bar of `Replace` and `Remove` only
- [x] on a dark _Cloth with a photo_ (`lightOn` of the cover's colour): `0 0 0 2px ink, inset 0 0 0 2px --on-ink`, radius 2, and the bar's `edge`; never on _Photo all over_ or _Photo with a title band_; redrawn at once on a colour or design pick
- [x] scenarios CV05 `Photo selected`, CV06 `Replace`, CV07 `Photo removed`, CV46 `Dark colour: photo selected`
- [x] `e2e/kit-next-cover-photo.spec.ts`
- **Browser check:** `/uikit/next/#/full/cover-editor?scenario=Photo%20selected` at 1440 × 900: the front has the 2 px ink ring and the dark bar `Zoom` `Rotate` `Replace` `Remove` near its top; Zoom to 160 % and drag the photo: it moves inside the front; `Remove` → bare front and the toast, `Undo` → the photo back
- **Done when:** `e2e/kit-next-cover-photo.spec.ts` green with the Spec's numbers (±0.5 px) for every C7 check line (rd-cover §6, rd-cover-2 §6) and one paint check (clipped screenshot pixels) that the ring and the moved photo show; `kit-next-cover-*.spec.ts`, `kit-next-frame-*.spec.ts`, `kit-next-book-*.spec.ts`, `kit-next-pages.spec.ts` green; existing `PhotoBar` users unchanged; `pnpm uikit:build && pnpm uikit:qa:quick` green; `uikit/src/**` untouched
