# design-r103-cover-photo

Tag: lite
Milestone: P5
Title: Bug: /next-roadmap-item design-r103-cover-photo
Status: done

## Scope

Designer parity rd-prod-w5 p2 (Round 103, M309; the Designer's M306). On the sample trip a photo dropped on the front cover or an endpaper is never drawn: the front keeps the waiting ground (`span.pk-cover-picture`, no `img`), the endpaper sheet has no `img` in `span.pk-endphoto`, the Cover bar's design thumbs stay `data-pic="wait"` at opacity 0, the whole book's cover cell has no `img`. The tray tiles and the whole book's endpaper cells draw it (the in-memory thumbs). The earlier M288 fix reached the tray only.

- [x] Root cause: `useCoverPicture` and `useEndpaperPhoto`'s picture read only `useCachedCoverUrl` (DerivedCache, read once per file key); the sample's assets have no file identity (no key), and a dropped real-folder photo may not be encoded yet
- [x] M309: one picture address for the cover and the endpapers, `src/polka/cover/usePhotoUrl.ts`: the sharpest DerivedCache image, else the tray's thumb (`subscribeThumb` / `getThumbUrl`, `ensureThumb` with `getAssetCacheKey`, as `TrayHost` asks)
- [x] Unit test `usePhotoUrl.test.ts`; e2e `e2e/polka-cover-photo-paint.spec.ts` (sample trip, a real carry onto the front and onto the front endpaper, paint + `img` boxes)
- **Browser check:** 1440 × 900, sample trip, carry a tray tile onto the front: within 2 s the front's `img.pk-pic` fills the front and paints the photo, the Cover bar's design thumbs are drawn at opacity 1 with no `data-pic="wait"`, the whole book's cover cell has a 133 × 100 `img` painting it; onto the front endpaper: a 1384 × 519 `img` painting it
- **Done when:** the checks above pass; undo / Replace / Remove still work (`polka-cover-photo.spec.ts`); typecheck, deps, knip, lint, stryker ≥85 on touched files, `pnpm test:e2e:changed:quiet` green; PR body lists M309 and every caller of the picture path
- **Hard nos:** no edits under `uikit/**`, `src/polka/editor/spread/CropHost.tsx`, `spread.css`, `src/polka/editor/design/**`, `src/core/**`, `text/**`, `src/polka/editor/masters/**`, `src/polka/sample/**`, `src/editor/session/**`, `src/polka/editor/layouts/**`, `slots/Sheet.tsx`, `src/polka/editor/tray/trayPhotos.ts`, rule files, `docs/agent-*.md`

## Done

`usePhotoUrl` (cover/endpaper picture address: DerivedCache, else the tray's thumb, asked for and watched) feeds `useCoverPicture` (Cover screen front and its bar's design thumbs through `coverOf`; `CoverFaceHost` for the whole book's cover cell, Finish and Plan) and the endpaper sheet (`useEndpaperPhoto`). The front's box is 667 × 500 with or without a photo against the kit's 647 × 485: a front size parity outside M309, the `img` fills the front. Library tiles (`BookTile`, `TileCover`) keep `useCachedCoverUrl` by the book summary's cover key: no open book and no thumb session there.
