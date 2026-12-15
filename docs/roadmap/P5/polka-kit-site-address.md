# polka-kit-site-address

Tag: feature
Milestone: P5
Title: Bug: /next-roadmap-item polka-kit-site-address
Status: done

## Scope

`[prep]` KH3 of `rd-prod-w8` (spec §3 KH3 row and the Done lines under the table; §10/§11 lane tables; §12; lane
`kit-shelf`, KH0 → KH7; `rd-prod-w8-1` §2.5 where it names KH3, KH5–KH7 build on `page.ts` / `NO_SCRIPT` later). No
pixel changes: if a seam changes a pixel, the seam is wrong, not the baseline. Only `uikit/src/shelf/**`, the door
line `page` in `src/shelf/kit.ts` (+ `src/shelf/kit.test.ts`) and its `SHELF_MODULES` line in
`scripts/check-polka-tree.mjs`. Off limits: `src/shelf/faces/**`, `src/shelf/model/**`, `.dependency-cruiser.cjs`,
`knip.json`, `src/polka/**`, `src/editor/**`, `src/core/**`, `src/render/**`, `src/site/**`,
`uikit/src/{cover,design,finish,start,settings,book,frame}/**`. `SiteMount.tsx` unedited.

- [ ] `reading.ts`: `ReadingOptions.onAt?: (book | null, view) => void` (the reader opened, turned, closed),
      `Reading.close()`, `ReadingOptions.root?: HTMLElement` (what goes full screen; default the site's root) passed
      to `createFullscreen` (through `reader.ts`).
- [ ] `shelf.ts`: `ShelfOptions.credits?: boolean` (false: no `Photo credits` in the footer whatever
      `seriesBySlug` holds); `makeHref: null` → `Make your own` not drawn, `Made with Polka` stands alone.
- [ ] New `shelf/site/page.ts`: `pageMarkup(owner, { makeHref, hold })`, the string `mountShelf` writes into its
      host, no DOM call inside; `NO_SCRIPT` (the line). `shelf.ts` builds from it. Door line `page`.
- **Browser check:** none beyond the kit e2e below (no pixel change).

## Done when

- `pnpm uikit:typecheck`, `pnpm typecheck`, `pnpm deps`, `pnpm knip`, `pnpm check:polka-tree` green.
- Unit tests for `onAt` (open / turn / close), `close()`, `root` passed to fullscreen, `credits: false`,
  `makeHref: null`, and `pageMarkup` equal to the markup `mountShelf` wrote before (string snapshot).
- Kit e2e pass unedited: `kit-next-shelf-*`, `kit-next-demo-site`, `kit-next-demo-book-site`,
  `kit-next-r90-site-lost`, `kit-next-r91-site-late-error`, `kit-next-paper-site`.
