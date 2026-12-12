# demo-wait-paper

Tag: feature
Milestone: P5
Title: Bug: /next-roadmap-item demo-wait-paper
Status: done

Item L2 of stage `rd-demo-book-1` (Designer Spec `shared/design/rd-demo-book-1/spec.md` §3, §7, §8, §9 L2; hand-off `rd-demo-book-1.md` 4.2–4.5). Kit only, new tree (`uikit/next/src`): the picture-loading state on paper and photo places, built on L1's `core/arrival.ts` and `ui/Picture/`.

## Scope

- [x] Places (Spec 3): `SpreadPaper` frame (ground `tone` on `.pk-slot`, or `.pk-slot-in` with a style; the picture a `Picture`), `PhotoTile` (ground on `.pk-tile`; `img[data-loaded]` becomes `data-pic="there"`; no tone: no shadow until the picture), the inspector's thumb, `Carried`, `PhotoPiece`
- [x] `Fit` (Spec 3, Designer decision): the ground is the picture's own box (the frame fitted to the photo's ratio from the data, placed by the focus, inside the crop)
- [x] `PhotoInFrame`: the pan's ratio comes from the data; `naturalWidth` only where the data has none
- [x] Scenarios (Spec 7): `tray-photos` / `Photos arriving`, `spread-list-panel` / `Photos arriving`, `pasteboard-workspace` / `A photo arriving`
- [x] e2e: new `e2e/kit-next-demo-wait-paper.spec.ts` (Spec 8 checks 1–5 and 8 with paint); specs reading `img[data-loaded]` move to `data-pic="there"`
- **Browser check:** `/uikit/next/#/feature/pasteboard-workspace?scenario=A photo arriving`: the frame of 05 is flat `rgb(181, 158, 128)` with page numbers, pager and tray drawn; `spread-list-panel` / `Photos arriving` cells in colour; `tray-photos` / `Photos arriving` tiles in colour, placed tiles at 0.38 with the tick
- **UI kit:** `uikit/next/src/book/SpreadPaper/SpreadPaper.tsx`, `uikit/next/src/ui/PhotoTile/PhotoTile.tsx`, `uikit/next/src/ui/Picture/Picture.tsx` (UI ref: uikit#/feature/pasteboard-workspace)

## Done when

- `e2e/kit-next-demo-wait-paper.spec.ts` covers Spec 8 checks 1, 2, 3, 4, 5, 8 with the numbers there (paint probes for colours)
- No `data-loaded` left in `e2e/` or `uikit/next/src`; with the default fixture (no fade) every touched spec passes unchanged in look
