# polka-kit-shelf-door-site

Tag: lite
Milestone: P5
Title: Bug: /next-roadmap-item polka-kit-shelf-door-site
Status: done

Why (KH8b, Designer Spec rd-prod-w8 §3 and §5): P46c polka-site-mount stopped because the site door `src/shelf/kit.ts` lacks `reading` and `shelf`; it mounts the kit's shelf through the door only. KH8a (#1214) made `uikit/src/shelf/site/**` pass the app's strict tsc; this item opens the door lines. Kind: groundwork, no behaviour and no pixel change.

## Scope

- [x] `src/shelf/kit.ts`: one `export *` line per module of `uikit/src/shelf/site/`, in `SHELF_MODULES` order (adds `book3d`, `engine`, `map`, `reader`, `reading`, `row`, `shelf`, `zoom`: P46c's `mountSite.ts` needs `reading`, `shelf` and the `engine` / `book3d` types and `knowFiles`).
- [x] `scripts/check-polka-tree.mjs`: the `SHELF_MODULES` block only; `src/shelf/kit.test.ts`: glob list and count follow the door.
- [x] `uikit/src/book/SpreadPaper/paperTone.ts` no longer imports `cover/tone` (outside the site door's allowed area, rd-prod-w8 §3): it carries the few sums it needs; a test holds them equal to `cover/tone` on every grey and 512 colours.
- **Out of scope:** every other block of `scripts/check-polka-tree.mjs`; `src/shelf/**` beyond the door and its test (P46c); `uikit/src/shelf/scenarios/**`, `PreviewBook/**`.
- **Browser check:** none (door lines and a same-result helper); kit e2e unedited.
- **UI kit:** no visual change; `pnpm uikit:build` + `pnpm uikit:typecheck` green.

## Done when

- `pnpm typecheck`, `pnpm deps`, `node scripts/check-polka-tree.mjs`, `pnpm knip`, `pnpm test src/shelf scripts/check-polka-tree` green.
- `src/shelf/kit.ts` re-exports all 15 site modules (incl. `reading` and `shelf`); the door test counts them.

## Perf

- No runtime change; no budget moves.
