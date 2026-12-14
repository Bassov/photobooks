# polka-kit-site-files

Tag: feature
Milestone: P5
Title: Bug: /next-roadmap-item polka-kit-site-files
Status: done

## Scope

`[prep]` KH1 of `rd-prod-w8` (spec §3 KH1 row and the Done lines under the table; lane `kit-shelf`, KH0 → KH7).
No pixel changes: if a seam changes a pixel, the seam is wrong, not the baseline. Only `uikit/src/shelf/**` (+ door
lines in `src/shelf/kit.ts` if the check files need no edit for them). Off limits: `scripts/check-polka-tree.mjs`,
`.dependency-cruiser.cjs`, `knip.json`, `src/polka/**`, `src/shelf/model/**`, `src/render/**`, `src/editor/**`,
`src/core/**`, `uikit/src/{settings,book,cover,frame,finish,start}/**`.

- [x] `book3d.ts`: no `sample/photos` import; `hasFile` starts as "every file named in `Photo.src` exists";
      `knowFiles` takes the whole rule (no sample wrap inside).
- [x] `Site/SiteMount.tsx`, `PreviewBook/PreviewMount.tsx`: give the sample's rule (`isSample(url) || …`, from
      `shelf/demo/books.ts`) on mount.
- [x] `engine.ts` `photoUrl(photo, res)`: no file at `res` → the nearest size the photo has, the larger first (today
      it asks 640). The PR says which sample photos lack 1600 but have 3840 (what changes).
- [x] `engine.css`: the cover's and the spine's type read `--ps-face-sans`, `--ps-face-serif`, `--ps-face-mono`,
      declared on `.pk-site` as `var(--font-ui)`, `var(--font-book)`, `var(--font-mono)` (no computed value change).
- [x] `book3d.test.ts` (and an `engine.test.ts` case for `photoUrl`). Door lines `book3d`, `engine` in
      `src/shelf/kit.ts` only if `check-polka-tree.mjs` / `kit.test.ts` need no edit for them; else listed in the
      PR body for the next item.
- **Browser check:** none beyond the kit e2e below (no pixel change).

## Done when

- `pnpm uikit:typecheck`, `pnpm typecheck`, `pnpm deps`, `pnpm knip`, `pnpm check:polka-tree` green.
- Kit e2e pass unedited: `kit-next-shelf-*`, `kit-next-demo-site`, `kit-next-demo-book-site`,
  `kit-next-r90-site-lost`, `kit-next-r91-site-late-error`, `kit-next-paper-site`.

## Done

- No photo lacks 1600 and has 3840 (kit manifest: `{160, 640, 1600}` or `{160, 640}`; sample: all four), so
  `photoUrl` asks the same files. Door lines `book3d`, `engine` held back: they need `SHELF_MODULES`
  (`check-polka-tree.mjs`) and `src/shelf/kit.test.ts` edits; listed in the PR for the next item.
