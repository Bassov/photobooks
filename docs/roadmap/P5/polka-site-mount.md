# polka-site-mount

Tag: feature
Milestone: P5
Title: Bug: /next-roadmap-item polka-site-mount
Status: done

## Scope

P46c of `rd-prod-w8` (spec §2 R1–R4, §4 the tree, §5 the P46c paragraph and Musts M1–M4, §10/§11 lane tables, §12).
After P46a (#1191 `src/shelf/model/**`), P46b (#1203 `src/shelf/faces/**`), KH1, KH3 (#1202) and KH8a/KH8b (#1239,
the door opens every site module). D8 override (Owner 2026-12-05): no interface size, the site reads no setting.
D9: book-page faces stay Inter, Lora. Files: `shelf.html`, `src/shelf/main.ts`, `src/shelf/mountSite.ts`,
`src/shelf/site.css`, `src/shelf/slots/{reader,address,head}.ts`, `src/shelf/model/sampleShelf.ts`, `vite.config.ts`
(one entry `shelf`), `e2e/polka-site-shelf.spec.ts` (+ unit tests). Read only: `src/shelf/faces/**`,
`src/shelf/kit.ts`, `uikit/**`, `src/site/**`. Off limits: `knip.json` (held by #1242: a needed entry goes in the
PR body), `scripts/check-polka-tree.mjs`, `scripts/vite-site-viewer-manifest.mjs`, `src/polka/**`,
`src/editor/**`, `uikit/src/shelf/PreviewBook/**`, `uikit/src/shelf/scenarios/personal-site/**`.

- [x] `shelf.html` + `src/shelf/main.ts`: reads the page's data and calls `mountSite`; with no data it shows the
      product's sample site (`sampleSite.ts`, as `site.html` does today); `?books=<n>` gives the first n of
      `sampleShelf(n)` (page sizes and page counts of the kit's `sets`: the eight, then the hundred's table), behind
      the same guard as today's `?sample`.
- [x] `src/shelf/mountSite.ts`, the twin of the kit's `SiteMount.tsx`: `siteRoot`, `mountShelf`, `mountReading`;
      fixes the signatures of the three slots (`slots/reader.ts` no `onOpen`, `slots/address.ts` writes nothing,
      `slots/head.ts` nothing); later items replace a slot file and never edit `mountSite.ts` / `main.ts`.
- [x] `src/shelf/site.css`: `html, body { height: 100% }`, `.pk-site { position: fixed; inset: 0 }`; the footer's
      `--ps-face-*` set so the cover type is the book's (Inter, Lora) and the chrome the kit's face.
- [x] `src/shelf/model/sampleShelf.ts` keeps its own page / format / count table (the kit's `sets` live in
      `uikit/src/shelf/demo/books.ts`, not behind the door).
- [x] `vite.config.ts`: one build entry `shelf`.
- **Browser check:** `/shelf.html?books=8` at 1440 × 900 beside `/uikit/#/full/personal-site?scenario=8 books&still=1`:
  the same header, eight boxes, label, count and footer.

## Done when

- M1 (e2e, 1440 × 900 vs `/uikit/#/full/personal-site?scenario=<name>&still=1`, rects and computed type within
  0.5 px, the same words but names and titles): SH01 header, the eight books' boxes, the label, the count, the footer.
- M2 (e2e reads the build manifest): the `shelf.html` bundle holds no module of `src/polka`, `src/ui`,
  `src/editor`; React only in the faces' lazy chunk; no three.js.
- M3: cover titles compute `Inter Variable` or `Lora Variable` (never Schibsted Grotesk / Newsreader); header and
  footer compute the chrome face.
- M4: a saved interface size of 150 % changes nothing.
- `pnpm typecheck`, `pnpm deps`, `pnpm knip`, `pnpm check:polka-tree` green. A missing kit seam is listed in the PR
  body, not edited.

## Done

`e2e/polka-site-shelf.spec.ts` (M1–M4, empty, sample, →) and unit tests under `src/shelf/`. The sample shelf's
`Make your own` takes the page's origin over `https:` (the kit's SH01 footer has it). Kit seam for P48a:
`ReadingOptions` passes no `face` to the reader. `knip.json` needed no entry.
