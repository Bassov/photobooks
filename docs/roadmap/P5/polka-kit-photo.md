# polka-kit-photo

Tag: feature
Milestone: P5
Title: Bug: /next-roadmap-item polka-kit-photo
Status: done

## Scope

`[prep]` K5 of `rd-prod-w2` (spec §2 R1, §3 K5 row; lane `kit-book`, after K3, K4 #1160, KS1 #1168, before K6).
No change without the new props: every existing scenario draws what it draws today; no kit e2e edited. Off limits:
`scripts/check-polka-tree.mjs`, `.dependency-cruiser.cjs`, `knip.json`, `src/polka/README.md`,
`src/polka/kitFrame.ts`, `kitCover.ts`, `kitFinish.ts`, `kitSettings*`, `uikit/src/frame/**`, `uikit/src/finish/**`,
`uikit/src/cover/**`, `src/polka/editor/**`, `src/polka/screens/**`, `src/polka/start/**`, `src/core/**`,
`src/editor/**`. K6 (`LayoutsSheet`, `Making`) is the next item. D8, D9 apply.

- [x] `PhotoInFrame`, `PhotoExtent`: optional slot `picture?: ReactNode` drawn in place of their own image (the kit
      passes none, so the kit draws as today); `Frame` from `book/types`.
- [x] `Carried`: `tone?: string` on its photos (no tone → the `Picture`'s own waiting ground, `groundOf`) and
      `bounds?: () => DOMRect` by prop (default the window, as K2's Tray); the kit's carry passes the sample tone.
- [x] Import paths only: `CaptionField.tsx`, `PageDrop.tsx`, `LayoutThumb.tsx` take their types from `book/types`.
- **Browser check:** none (no product user yet; the kit's photo-in-frame, crop and carry e2e specs pass unedited).

## Done when

- Component tests: `picture` given → it renders in place of the own image, the own `img` absent; no `picture` →
  markup as today; `Carried` `tone` reaches the photo ground; `bounds` used instead of the window.
- `pnpm uikit:typecheck`, `pnpm typecheck`, `pnpm deps`, `pnpm knip`, `pnpm check:polka-tree` green; the kit e2e
  specs that `git grep -l` finds for the `PhotoInFrame` / `PhotoExtent` / `Carried` classes pass unedited; the PR
  body lists each Spec K5 line and how it is met.

## Done note

2026-12-14: PhotoExtent draws a given `picture` in its pale photo's placed box in place of its own img; PhotoInFrame passes it through. Carried takes each photo's `tone` (none: the table ground) and `bounds` (default the window); the kit's carry hook passes the sample tone, so both demos draw as today. Types from `book/types` and `SpreadPaper/Slot`. No door line: T1 holds `kitBook.ts` to `BOOK_MODULES` (check-polka-tree off limits). The kit's e2e specs for the three parts (18 specs, 188 tests) pass unedited.
