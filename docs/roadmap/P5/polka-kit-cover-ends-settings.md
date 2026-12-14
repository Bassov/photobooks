# polka-kit-cover-ends-settings

Tag: feature
Milestone: P5
Title: Bug: /next-roadmap-item polka-kit-cover-ends-settings
Status: done

## Scope

`[prep]` KC4 of `rd-prod-w5` (spec §2 R1, §3 KC4 row; lane `kit-cover`, after KC3 #1187; last of the chain;
consumers P36a Endpaper, P37b Book settings). The endpaper's photo, Book settings and the shop list take their data
by props; the old names stay the demo's wrappers with today's signature, so every outside caller and scenario is
unedited. At most 6 source files change in content. Off limits: `scripts/check-polka-tree.mjs`,
`.dependency-cruiser.cjs`, `knip.json`, `src/polka/README.md`, `kitBook.ts`, `kitFrame.ts`, `kitFinish.ts`,
`kitSettings*`, `kitShelf.ts`, `uikit/src/book/**`, `uikit/src/frame/**`, `uikit/src/settings/**`,
`uikit/src/shelf/**`, `uikit/src/start/**`, `src/polka/**` else, `src/render/**`, `src/shelf/**`, `src/core/**`,
`src/editor/**`; every `e2e/kit-*.spec.ts` unedited. Product slots (P36a, P37b) are not wired here. D8, D9 apply.

- [x] New `EndpaperPhoto/EndpaperPhotoView.tsx`, as `CoverPhotoView`: the state it reads as an interface it
      declares, its own photo type `{ id, src, alt, ratio, crop }`, `picture?: ReactNode`. `EndpaperPhoto.tsx`
      the demo's wrapper with today's signature.
- [x] `EndpaperSheet/EndpaperSheet.tsx` only if it needs more than an import path.
- [x] `BookSettings/BookSettings.tsx`: `shops: readonly Shop[]`, `pagesTaken?` and the lists it passes down, by
      props (a `BookSettingsDemo.tsx` wrapper under today's export name if a caller outside `cover/` would change).
- [x] `PagesGroup.tsx`, `PrintGroup.tsx`, `ShopList/ShopList.tsx`: the shops and what they read by props.
- [x] Door lines in `src/polka/kitCover.ts` (EndpaperPhotoView, BookSettings parts, ShopList, their prop types),
      unless `check:polka-tree` would need a script edit (then listed in the PR body).
- [x] No pixel change: with default props every kit page and scenario paints as today; no baseline renewed.
- **Browser check:** none (no product user yet); the kit's endpaper and book-settings e2e specs pass unedited.

## Done when

- Component tests: each View/part renders from plain props (no hook, no demo store); an empty `shops` list and
  `pagesTaken` are honoured; the demo wrappers give today's markup.
- `pnpm uikit:typecheck`, `pnpm typecheck`, `pnpm deps`, `pnpm knip`, `pnpm check:polka-tree` green; the kit e2e
  specs that `git grep -l` in `e2e/` finds for the EndpaperPhoto / EndpaperSheet / BookSettings / PagesGroup /
  PrintGroup / ShopList classes pass unedited; the PR body lists each Spec KC4 line and how it is met.

## Done note

- `BookSettingsView.tsx` holds the View and `BookSettings.tsx` stays the wrapper (R1's `<Name>View` pattern), so no
  `BookSettingsDemo.tsx` and no caller outside `cover/` changes. No door lines: the door is held to
  `COVER_MODULES` in `scripts/check-polka-tree.mjs` (off limits); they are listed in the PR body for P43a.
