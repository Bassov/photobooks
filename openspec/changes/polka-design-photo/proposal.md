## Proposal

Roadmap: `docs/roadmap/P5/polka-design-photo.md`. UI ref: kit `inspector`, `photos-in-design`.

### Scope out

- Tray, placing, Fill (P28a); the menu's `Crop` row (P26).
- Product code for P24b / P27d / P25c: door lines only.

### Delta / Risk

- e2e: empty (`Place photo…`), happy (file, sliders: one step each), interact (crop open, drag, Esc). No page-level H/V scroll; only the panel slot scrolls.
- Crop opener sits in the Photo slot (`DesignHost.tsx` held by #1319): panel closed by `I` → no Enter / double-click crop.
