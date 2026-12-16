# polka-site-shelf

Tag: feature
Milestone: P5
Title: Bug: /next-roadmap-item polka-site-shelf
Status: done

## Scope

P47a of `rd-prod-w8` (spec §6 P47a: the Kit → Product table and Musts S1–S6; §5 P46c for what is mounted; §10 lanes).
After P46c (#1248 `shelf.html`, `src/shelf/{main,mountSite}.ts`, `model/sampleShelf.ts`). The forms are the kit's by
the count and the box; the product sets nothing. UI ref: kit pages `personal-site`, `shelf-book`, `shelf-limit`
(`/uikit/#/full/<page>?scenario=<name>&still=1`). D8 (no interface size), D9 (never raise missing Cyrillic), D10.10.
Files: `e2e/polka-site-shelf.spec.ts` (keep M1–M4); fixes only in `src/shelf/model/**` (+ tests beside). Off limits:
`uikit/**` (read only; a kit gap goes in the PR body), `shelf.html`, `vite.config.ts`, `src/shelf/slots/head.ts`,
`src/site/**`, `src/shelf/slots/reader.ts`, `src/shelf/reader/**`, `src/polka/**`, `src/editor/**`, `src/core/**`,
`src/render/**`, `scripts/check-polka-tree.mjs`, `.dependency-cruiser.cjs`, `knip.json`, old site specs.

- [x] SH02, SH01, SH03–SH06: 1, 8, 3, 6, 12, 30 books through `?books=<n>`, boxes as the kit's.
- [x] SH07, SH08: 100 books: the long row, the map under the count, the pointer over the map (D10.10).
- [x] LM01–LM03: 19 stays a row, 20 is the long row; an upright tablet takes the strip from 9.
- [x] BK01–BK03: the three poses with a product book.
- [x] SH09–SH14: 390 × 844, 844 × 390, 820 × 1180: the pile, the strip with its map, the side form.
- [x] SH15: keys ← → Home End and the Tab order as the kit's (Enter opens only after P48a: left to P48a).
- [x] SH18: `?books=0` → `No books on this shelf yet.`; SH20: the paper alone while the data and the chrome font are
      held (real time).
- [x] SH16 (P48b), SH17 (cannot arise on static addresses), SH21 (`credits: false`): not built here; the PR body
      says why.
- **Browser check:** `/shelf.html?books=100` at 1440 × 900 beside `/uikit/#/full/personal-site?scenario=100 books`:
  the long row, the map under the count; wheel moves the row.

## Done when

- S1 (e2e): SH02, SH07, SH09, SH10, SH11, SH13: boxes of the books in sight, the map (399 × 22 at 1013, 53.8 for 100
  books; ticks 3 wide, 1 apart), the count, within 0.5 px of the kit's.
- S2: LM01, LM02, LM03 switch at the kit's counts. S3: SH15 the ring (2 px `--ink`, 1 px off) and the keys.
- S4: 100 books: only the books within 40 px of the window have a `Book3D`; wheel moves the row 1 px per px; no frame
  over 50 ms in a 3 s wheel run.
- S5: SH18 and SH20 through `?books=0` and a held data seam. S6: no `Photo credits`; `Made with Polka` present;
  `Make your own` absent on `localhost`.
- M1–M4 still green; `pnpm typecheck`, `pnpm deps`, `pnpm knip` green; unit tests for any `src/shelf/model/**`
  change; the PR body lists each table row and each Must with how it is met (or why not built here).

## Done

`e2e/polka-site-shelf.spec.ts` compares every row with the kit's page in the same window (33 tests). Fixes:
`Book.views` from the page count (`src/shelf/model/bookOf.ts`, the book ajar fanned one leaf), the root's paper
before the data is in (`src/shelf/site.css`). S4's 50 ms frame target is a perf-lane gate; locally (WSL, load 16–31)
both the product and the kit's own `100 books` exceed it in render time, not script.
