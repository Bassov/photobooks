# design-r127-endpaper-cell-sharp

Tag: lite
Milestone: P5
Title: Bug: /next-roadmap-item design-r127-endpaper-cell-sharp
Status: done

## Scope

- [ ] **M346** (Designer parity rd-prod-w5 p6): the Whole book's front and back endpaper cells draw the file their sheet draws, by M321's rule (`usePhotoUrl` / `useSharpUrl`): the tray thumb at once, the sharp decoded file swapped into the same `img`, no empty frame. A zoomed photo is no longer upscaled from its thumb (front landscape at 400 % was ×1.66, back portrait at 200 % ×1.25; now the drawn width ≤ the file's natural width). The cell's picture box stays equal to the sheet's to 0.001 (M336) at every crop and on Rotate; M332 and M321 unchanged. Every `getThumbUrl` caller in `src/polka` that draws an endpaper or cover photo under a crop is listed in the PR body as fixed or left out with a reason.
- **Browser check:** e2e `polka-cover-photo-paint.spec.ts` M346 at 1440 × 900: front at 400 %, back at 200 %: each cell `img` natural width ≥ its drawn width, the first frame after opening the whole book shows a picture, and the cell box equals the sheet's to 0.001.
