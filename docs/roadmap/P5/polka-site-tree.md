# polka-site-tree

Tag: feature
Milestone: P5
Title: Bug: /next-roadmap-item polka-site-tree
Status: done

## Scope

`[prep]` P49a of `rd-prod-w8` (spec §8 P49a block: Musts O1–O4, the Designer decision on icons; "Files of open
waves"; §10 lane `site-out`). Files: `src/site/siteInput.ts`, `src/site/export/{buildSiteTree,types}.ts` + their
tests, `scripts/vite-site-viewer-manifest.mjs` + its test. Off limits: `src/shelf/**` (read), `uikit/**`,
`src/polka/**`, `src/core/**`, `src/editor/**`, `src/publish/**`, `scripts/check-polka-tree.mjs`, `knip.json`,
`.dependency-cruiser.cjs`, `package.json`, `vite.config.ts`, `site.html`, `src/site/{startSite,main}.tsx`.
D9: book-page faces stay Inter, Lora.

- [ ] Catalog entries carry `design` from `designOf(book)` (the tone fields `coverOf` reads, `spine.cloth` and
      `ink`, are written already); `SiteMeta.madeWith?`: the input's, else the worker's `location.origin`;
      absent on `localhost`.
- [ ] The viewer bundle lists the chrome face (`schibsted-grotesk-latin-wght-normal.woff2`, `-latin-ext-`) in
      `fonts/` next to Inter and Lora as `public/fonts/fonts.css` lists them; `inter-latin-opsz-normal` is no longer
      listed or preloaded.
- [ ] `favicon.ico`, `favicon.svg`, `apple-touch-icon.png` at the site root, with their three `<link>` lines as
      page assets; no `site.webmanifest`, no `icon-192/512` (Designer decision).
- [ ] Same input in any order → identical bytes (`buildSiteTree.pbt` edited only for new paths).
- **Browser check:** none (nothing wired to a screen; P49b swaps the site).

## Done when

- Unit: O1 a book with design `type` (kit `C`) → `entry.design === 'type'`; O2 `madeWith` given, absent → the
  worker origin, absent on `localhost`; O3 the tree lists the font files and the three icon files once each; O4
  the property tests pass unedited but for new paths.
- `pnpm typecheck`, `pnpm deps`, `pnpm knip`, `pnpm check:polka-tree` green; `pnpm stryker:diff` 0 NoCoverage on
  changed files. A needed check-file line is listed in the PR body, not edited.
