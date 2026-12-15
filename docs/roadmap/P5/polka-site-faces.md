# polka-site-faces

Tag: feature
Milestone: P5
Title: Bug: /next-roadmap-item polka-site-faces
Status: done

## Scope

`[prep]` P46b of `rd-prod-w8` (spec §5 P46b block incl. the Designer decision on single first/last pages, Musts F1
and F3; §10/§11 lane tables, §12). After KH2 (#1192: `RenderOptions.face`, `Face.dispose`, `Book.views`) and P46a
(#1191: `src/shelf/model/**`). Files: `src/shelf/faces/**` and one `knip.json` entry. Read only: `src/shelf/model/**`,
`src/shelf/kit.ts`, `src/render/**`, `src/site/**`. Off limits: `uikit/**`, `src/shelf/kit.ts`, `src/render/**`,
`src/site/**`, `src/polka/**`, `src/core/**`, `src/editor/**`, `scripts/check-polka-tree.mjs`,
`.dependency-cruiser.cjs`, `package.json`, `vite.config.ts`, `vitest*.ts`, `stryker*.mjs`. D8: no interface size.
D9: book-page faces stay Inter, Lora.

- [x] `faceOf(data)` returns KH2's `face(book, view, side, res)`: view 0 and the end are not the product's (`null`);
      view v is the product's spread v − 1, side `L` / `R` its page. The element holds `PageFace` (as `SiteSlide.tsx`
      draws it: `resolveSpread`, `SpreadView`, `ImageRef` with `sizes` from `res` px) in one React root per face,
      unmounted in `dispose`.
- [x] Every `<img>` of a face goes through the kit's `arrive` (RD15, RD17).
- [x] A single first or last page: its other side is the endpaper's face when the book has endpapers, else the
      paper.
- [x] `src/render/SpreadView.*` not edited (`chrome="none"` only if already on main).
- [x] The PR body answers how many faces the kit holds at once in the reader and in All pages and where it drops
      them; All pages makes every face of a book, so `faceOf` makes the ones in sight and about one row around, the
      rest on scroll.
- **Browser check:** none (nothing mounts a face until P48a; F2 is P48a's e2e).

## Done when

- Unit: F1 a face of a spread with a turned frame, a frame style, a Lora text frame and a page number equals
  `SiteSlide`'s `PageFace` of the same page (DOM snapshot); F3 each face `<img>` has the kit's waiting mark before
  `load`; view mapping (0, v, end); single first / last page with and without endpapers; `dispose` unmounts the root.
- `pnpm typecheck`, `pnpm deps`, `pnpm knip`, `pnpm check:polka-tree` green; `pnpm stryker:diff` 0 NoCoverage on
  changed files. Nothing wired to a screen. `knip.json`: one entry for `src/shelf/faces/**` the way P46a did for
  `src/shelf/model/`. A needed `check-polka-tree.mjs` / `.dependency-cruiser.cjs` line is listed in the PR body, not
  edited.

## Done

`src/shelf/faces/faceOf.ts` (`faceOf`, `pageOf`; no React) and `PageFace.tsx` (the lazy chunk: one root per face
around `SiteSlide`'s `PageFace`, drawn `res` px wide and scaled to the paper, every `<img>` through `arrive` with the
paper's colour). F1, F3, mapping, single pages, lazy mount and `dispose` in `faceOf.test.tsx`. With `face` given,
KH2 asks it for the title and end views too and draws only the paper when it returns `null`: the kit's own title and
end are not drawn (P48a's call). No tree-check line was needed; `knip.json` holds `src/shelf/faces/faceOf.ts!`.
