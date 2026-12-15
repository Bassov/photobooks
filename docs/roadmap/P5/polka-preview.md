# polka-preview

Tag: feature
Milestone: P5
Title: Bug: /next-roadmap-item polka-preview
Status: done

## Scope

P50a of Designer Spec `rd-prod-w8` §9 (UI ref `uikit#/feature/site-preview-mode`; D8: no interface size, V7 not
applicable; D9). P50b (`Preview` in the bar, the `EditorScreen` mount) is not in this item.

- [ ] `src/polka/preview/**` (+ unit tests): `previewStore.ts` (open / close), `PreviewLayer.tsx` (the kit's
      `Preview` layer over the editor, the editor `inert` and as it was left), `previewBook.ts` (the live book as the
      kit's `Book`: `bookOf` / `coverOf` on the store's book, pages through `pageOf` with the editor's own pictures;
      nothing written or uploaded), `previewTestApi.ts` (opens it until P50b).
- [ ] Reader `form: "preview"`: `Close the book`, no `Copy link`, no next book on the end card; full screen = the
      Preview's root; Esc order zoom → reader → Preview; while open no key reaches the editor.
- [ ] Door: `src/polka/kitShelf.ts` opens `shelf/PreviewBook/preview` and `frame/Preview/Preview`;
      `scripts/check-polka-tree.mjs` `KIT_SHELF_MODULES` (+ its test lines).
- [ ] e2e Musts V1–V6 in `e2e/polka-preview.spec.ts` (rects within 0.5 px against
      `/uikit/#/full/site-preview-mode?scenario=<name>&still=1`); V7 not applicable (D8).
- **Browser check:** `?ui=polka&testLibrary`, `window.__polkaPreview.open()`: the book in the hand, Open the book,
  Esc three times back to the editor.

## Done when

`pnpm typecheck`, `pnpm uikit:typecheck`, `pnpm deps`, `pnpm knip`, `pnpm check:polka-tree` green; unit tests of the
preview modules pass; `e2e/polka-preview.spec.ts` V1–V6 green; no existing e2e edited; the PR body lists each P50a
Spec line and Must with how it is met (V7 → D8).
