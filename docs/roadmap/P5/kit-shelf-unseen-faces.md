# kit-shelf-unseen-faces

Tag: lite
Milestone: P5
Title: Bug: /next-roadmap-item kit-shelf-unseen-faces
Status: done

## Scope

Review 1262: the kit's `100 books` shelf (and the product site's S4, which mounts the same modules through `src/shelf/kit.ts`) draws wheel-scroll frames of 83–131 ms on a software compositor. Designer spec `kit-shelf-perf`: stop drawing three faces per book nobody sees. Kit change only; no `src/` edits.

- [x] `uikit/src/shelf/site/book3d.css`: `block-face` not drawn while the cover is shut (any pose); `back-in` not drawn while the book is `is-shelved`
- [x] `uikit/src/shelf/site/book3d.ts`: `is-shelved` toggled in `_apply` (pose `spine`, shut, `|ry − 90| ≤ 20`, no tip / rx / rz / lift / out / z, `sc` 1, own camera with the eye between foot and top); `ROW_COVER = 0.5` for the covers' raster scale in the row, 1 in the pile
- [x] `uikit/src/shelf/site/shelf.ts`: the desktop row gives each book its camera (`it.cam = cam`)
- [x] P1 `e2e/kit-shelf-frames.spec.ts` (`frame-budget gates`): kit `100 books`, 3 s wheel run, every frame < 58 ms, median ≤ 34 ms
- [x] P2 `e2e/polka-site-shelf.spec.ts` S4: the same two lines for the product; (a) and (b) stay
- [x] P3 look against the old drawing forced back: ≤ 0.8 % of the 1440 × 600 clip differs by > 12 levels, no run wider than 3 columns, at the row's start and 1200 px along
- [x] P4 unit `uikit/src/shelf/site/book3d.shelved.test.ts`: `is-shelved` on and off per condition; `--rsc` 0.5 in the row, 1 in the pile, ≥ `--rs` out of the row
- [x] P5 the book in hand keeps `back-in`, shows `block-face` when opened; a hovered spine keeps `back-in`
- [x] P6 the shelf specs pass unedited apart from P2
- **Browser check:** kit `#/full/personal-site?scenario=100 books` at 1440 × 900: the row looks as before (hairlines only), wheel scroll smooth
- **Done when:** typecheck, lint, unit green; P1, P3, P5 pass locally; P2 passes; `pnpm test:e2e:changed:quiet` green; PR body lists P1–P6 with tests and the measured median / worst frame before and after
- **Hard nos:** no flat row, no looser frame line, no hiding the eye-side cover, no retries or longer timeouts; phone pile untouched
