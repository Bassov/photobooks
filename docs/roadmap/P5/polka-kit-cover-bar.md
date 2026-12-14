# polka-kit-cover-bar

Tag: feature
Milestone: P5
Title: Bug: /next-roadmap-item polka-kit-cover-bar
Status: done

## Scope

`[prep]` KC3 of `rd-prod-w5` (spec §2 R1 and the "Places not built yet" rows for P35b and P38c, §3 KC3 row; lane
`kit-cover`, after KC2 #1182; before KC4). The cover's bar, the Title font list and its button take their data by
props; `CoverBar` stays the demo's wrapper with today's signature (the hooks stay in `demo/fonts.ts`), so every
outside caller and scenario is unedited. Off limits: `scripts/check-polka-tree.mjs`, `.dependency-cruiser.cjs`,
`knip.json`, `src/polka/README.md`, `kitBook.ts`, `kitFrame.ts`, `kitFinish.ts`, `kitSettings*`, `kitShelf.ts`,
`uikit/src/book/**`, `uikit/src/frame/**`, `uikit/src/settings/**`, `uikit/src/shelf/**`, `uikit/src/start/**`,
`src/polka/**` else, `src/render/**`, `src/shelf/**`, `src/core/**`, `src/editor/**`; every `e2e/kit-*.spec.ts`
unedited. KC4 (Endpaper, BookSettings) is the next item. D8, D9 apply.

- [ ] New `CoverBar/CoverBarView.tsx`: `designs`, `colours`, `faces` and the font reader's answers by props in
      place of `useFontReader`; `off?: readonly ("design" | "colour")[]` (the named groups not drawn);
      `canAdd?: boolean`, default true. `CoverBar.tsx` the demo's wrapper.
- [ ] `FontList/FontList.tsx`: `faces`, `words`, `canAdd` by props; `canAdd={false}` → the `Add a font file…` row
      and its rule are not drawn.
- [ ] `FontButton/FontButton.tsx`: what it reads by props, types from `cover/types`.
- [ ] No pixel change: with default props every kit page and scenario paints as today; no baseline renewed.
- **Browser check:** none (no product user yet); the kit's cover bar and font e2e specs pass unedited.

## Done when

- Component tests: each View renders from plain props (no hook); `off` hides exactly the named group;
  `canAdd={false}` drops the add row and its rule; defaults give today's markup.
- `pnpm uikit:typecheck`, `pnpm typecheck`, `pnpm deps`, `pnpm knip`, `pnpm check:polka-tree` green; the kit e2e
  specs that `git grep -l` in `e2e/` finds for the CoverBar / FontList / FontButton classes pass unedited; the PR
  body lists each Spec KC3 line and how it is met.

## Done note

2026-12-15: CoverBarView takes designs, colours, faces, the title's font, the photo's tone, the book's added fonts, the font words and the reader by props, with `off` and `canAdd`; CoverBar is the demo's wrapper with today's signature (`useFontReader`, `BookFontsContext` stay in `demo/fonts.ts`). FontList takes `faces`, `added`, `words`, `canAdd`; FontButton `wrong`. Reader types in `cover/types`, `lostFont` in `cover/designs`. The 56 kit cover bar / font e2e tests pass unedited. No door lines: T1 holds `kitCover.ts` to `COVER_MODULES` (check-polka-tree off limits); the lines are listed in the PR.
