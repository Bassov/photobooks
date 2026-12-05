## Decisions

Numbers: spec rd-frame 3 / 4.7 and board `32`.

1. A plain `div role="toolbar"` (Tab, not arrow roving) with RAC `Button` / `ToggleButton` and the kit `Slider` under scoped overrides. Shift + arrows step 25 in the bar itself (RAC's page step is 30).
2. Text `--on-ink` (hand-off 4.7 wins over the drawing's `--paper`). The on-ink tints stay literal rgba, kit-local like `Slider.css`; the new kit has no tint-on-ink token and `docs/design.md` covers the product only.
3. Pure `placePhotoBar(photo, table, bar, avoid?)`: centred 10 px up, clamped 8 px inside the table; upper when the photo's lower edge leaves the table or comes within 12 px of `avoid`. Recomputed on resize.
4. Demo: the 440 × 176 page piece is the bar's table; C06's photo runs past its lower edge. Esc first switches Caption / Replace off, then lets the photo go.
5. Three Studio photos in `public/photo-bar/` with CREDITS.md.

## Touch-set & Test Plan

| Path                                                           | Why                   |
| -------------------------------------------------------------- | --------------------- |
| `uikit/next/src/frame/PhotoBar/PhotoBar.tsx`                   | bar                   |
| `uikit/next/src/frame/PhotoBar/PhotoBar.css`                   | bar                   |
| `uikit/next/src/frame/PhotoBar/placePhotoBar.ts`               | placement             |
| `uikit/next/src/frame/PhotoBar/PhotoPiece.tsx`                 | demo, cell            |
| `uikit/next/src/frame/PhotoBar/PhotoPiece.css`                 | demo, cell            |
| `uikit/next/src/frame/scenarios/photo-bar/01-at-rest.tsx`      | C01                   |
| `uikit/next/src/frame/scenarios/photo-bar/02-zoom-160.tsx`     | C02                   |
| `uikit/next/src/frame/scenarios/photo-bar/03-caption-on.tsx`   | C03                   |
| `uikit/next/src/frame/scenarios/photo-bar/04-replace-on.tsx`   | C04                   |
| `uikit/next/src/frame/scenarios/photo-bar/05-narrow-photo.tsx` | C05                   |
| `uikit/next/src/frame/scenarios/photo-bar/06-upper-edge.tsx`   | C06                   |
| `uikit/next/src/pages/rd-frame.ts`                             | registry              |
| `uikit/next/src/components-page/sections/255-photo-bar.tsx`    | card                  |
| `uikit/next/src/components-page/sections/255-photo-bar.css`    | card                  |
| `uikit/next/public/photo-bar/CREDITS.md`                       | credits               |
| `e2e/kit-next-frame-photobar.spec.ts`                          | R8 checks             |
| `e2e/kit-next-frame-shell.spec.ts`                             | pin: photo bar row    |
| `e2e/kit-next-index.spec.ts`                                   | pin: 23 features      |
| `e2e/kit-next-pages.spec.ts`                                   | pin: pager / 23       |
| `e2e/kit-next-choices.spec.ts`                                 | pin: sliders per card |

Tests: e2e only (no kit unit lane): C01–C06 boxes and colours, real hover / press / Tab, slider keys and halo, Esc, clamp at both edges, upper place, card vs live, one paint probe.
