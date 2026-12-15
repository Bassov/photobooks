## Decisions

1. **Layer, not host.** `EditorScreen` cannot be wrapped (P50b adds one line), so `PreviewLayer` draws the kit's
   `Preview` itself, portalled into a fixed `po-preview` box on `body`, and does `PreviewHost`'s work: every other child
   of `body` is `inert` while open (the editor stays mounted, untouched); focus goes to `Back to editing`, and on close
   back to the opener, else the bar's `Preview`, else `More`.
2. **Light mount.** `PreviewLayer` reads `previewStore` and lazy-loads `PreviewOpen.tsx` (the door's `preview.ts`
   brings the site's engine): the editor chunk does not grow.
3. **Keys.** While open `suspendEditorKeys()` holds (the keymap's `suspended-off`); a window capture listener asks
   `api.key(e)` first (zoom → full screen → reader), then Esc closes the Preview.
4. **The live book.** `previewBook.ts`: an entry (`siteBookFacts`, `designOf`) → `bookOf` + `spreadsOf`; the cover
   photo is the editor's tier-or-thumb URL; author from the site settings (`ownerOf`). Read once at open.
5. **Faces.** `faceOf` keeps only page-relative URLs (`imageSrc`), so `PreviewPage.tsx` mounts `PageFace` with
   `renderSlide` = `SpreadView chrome="none"` on the store's paint snapshot and `resolveSpreadPreviewUrl`; tiers held
   under `polka-preview:<spread>:<side>`. `pageOf` picks the page.
6. **Seam.** `previewTestApi.ts` (`window.__polkaPreview`) mounts its own layer when none is mounted; loaded from
   `mountPolka.tsx`'s test-fixture block (one line, as `paperTestApi`).

7. **Security.** Picture URLs are borrowed from the editor's caches (not created or revoked here); nothing is written
   or uploaded; the seam loads only under `VITE_TEST_FIXTURES`.
8. **Look.** No new tokens: the kit's parts and tokens; `preview.css` only places the fixed box (`position`, `inset`,
   `z-index`). `ui-review` before push.

## Touch-set & Test Plan

- Files: `src/polka/preview/{previewStore.ts,PreviewLayer.tsx,PreviewOpen.tsx,previewBook.ts,PreviewPage.tsx,previewTestApi.ts,preview.css}`
  (+ tests), `src/polka/kitShelf.ts` (+ `kitShelf.test.ts`), `src/polka/mountPolka.tsx` (one line),
  `scripts/check-polka-tree.mjs` (`KIT_SHELF_MODULES` only), `scripts/check-polka-tree.test.mjs`,
  `e2e/polka-preview.spec.ts`.
- Reuse: kit `mountPreview`, `Preview`; `src/shelf` `bookOf`/`coverOf`/`spreadsOf`/`pageOf`; `PageFace`, `SpreadView`.
- No other gate config (`knip.json`, `.dependency-cruiser.cjs`) unless the door needs one line.
- Tests: unit store / book / layer (kit mocked) / page / test API; e2e V1–V6 (happy V1–V3, interact V4–V5, faces V6).
