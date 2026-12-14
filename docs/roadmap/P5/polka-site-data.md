# polka-site-data

Tag: feature
Milestone: P5
Title: Bug: /next-roadmap-item polka-site-data
Status: done

## Scope

`[prep]` P46a of `rd-prod-w8` (spec §4, §5 P46a block: the Kit ↔ Product table, `Photo.dominant`, Musts D1–D5;
§10 lane `site`). Files: `src/shelf/model/**` only. Off limits: `uikit/**`, `scripts/check-polka-tree.mjs`,
`.dependency-cruiser.cjs`, `knip.json`, `src/polka/**`, `src/core/**` (read), `src/editor/**`, `src/render/**`,
`src/site/**` (read).

- [x] A published catalog entry (`SiteCatalogBook`, `design` optional) as the kit shelf's `Book` / `Photo` /
      owner, per the table: page cm and format class by ratio, views, `coverOf` via `coverDesign.ts` +
      `coverTone.ts`, spine cloth / ink, spreads empty until opened, Photo `src` sizes with missing sizes left
      out, owner from `homeHead` / `homeLead`, catalog order, no credits, `makeHref` rule.
- [x] `Photo.dominant`: the asset record's colour if it has one today, else `entry.paper`; nothing computed.
- **Browser check:** none (no UI; nothing mounts the model until P46c).

## Done when

- Unit: D1 every `sampleSite.ts` entry mounts through the kit's `mountShelf` (happy-dom) without a throw; D2 a
  200 × 250 mm book → page 20 × 25, `portrait`; D3 no `design` → `designOf` of a book with none; D4 `coverOf`
  imports `coverDesign.ts` and `coverTone.ts` and holds no colour sum; D5 no `site-large` → no 3840 key.
- `pnpm typecheck`, `pnpm deps`, `pnpm check:polka-tree` green; `pnpm knip` as far as the lane allows (a
  `knip.json` prep entry is KD0's).

## Done

`src/shelf/model/` (`bookOf`, `coverOf`, `photos`, `owner`, `kitShape`), D1–D5 in `shelfData.test.ts`.
`Photo.dominant` = `entry.paper` (no asset colour today). The kit's types are written by shape (the door has no
`shelf.ts` line); `knip --production` needs `"src/shelf/model/bookOf.ts!"` in `knip.json` until P46c (KD0's file).
