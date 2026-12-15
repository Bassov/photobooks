## Decisions

1. **Layer, not host.** `EditorScreen` cannot be wrapped (P50b adds one line), so `PreviewLayer` draws the kit's
   `Preview` itself, portalled into a fixed `po-preview` box on `body`, and does `PreviewHost`'s work: every other child
   of `body` is `inert` while open (the editor stays mounted, untouched); focus goes to `Back to editing`, and on close
   back to the opener, else the bar's `Preview`, else `More`. The book's site root is portalled into `.pk-preview`, as
   the kit's `PreviewBook` does.
2. **Light mount.** `PreviewLayer` reads `previewStore` and lazy-loads `PreviewOpen.tsx` (the door's `preview.ts`
   brings the site's engine): the editor chunk does not grow.
3. **Keys.** While open `suspendEditorKeys()` holds (the keymap's `suspended-off`); a window capture listener asks
   `api.key(e)` first (zoom → full screen → reader), then Esc closes the Preview.
4. **The live book.** `previewBook.ts`: an entry (`siteBookFacts`, `designOf`) → `bookOf` + `spreadsOf`; author from
   the site settings (`ownerOf`). Read once at open. The cover's picture is `useTierPreviewUrl` under its own hold
   (`polka-preview:cover`, the old `SitePreview`'s tier), taken once it is there.
5. **Faces.** `faceOf` keeps only page-relative URLs (`imageSrc`), so `previewFace.ts` mirrors it (`pageOf`, mounted
   near the screen) and mounts `PreviewPage.tsx`: `PageFace` with `renderSlide` = `SpreadView chrome="none"` on the
   store's paint snapshot and `resolveSpreadPreviewUrl`; tiers held under `polka-preview:<spread>:<side>`.
6. **Seam.** `previewTestApi.ts` (`window.__polkaPreview`) mounts its own layer when none is mounted; loaded from
   `mountPolka.tsx`'s test-fixture block (one line, as `paperTestApi`).
7. **Security.** Picture URLs are borrowed from the editor's caches (not created or revoked here); nothing is written
   or uploaded; the seam loads only under `VITE_TEST_FIXTURES`.
8. **Look.** No new tokens: the kit's parts and tokens; `preview.css` only places the fixed box (`position`, `inset`,
   `z-index`). `ui-review` before push.
9. **Kit, types only.** `Preview.tsx` `onPress` and `preview.ts` `face` / `fullRoot` pass optional props by spread:
   the app's `exactOptionalPropertyTypes` refuses `undefined` there. No behaviour or pixel changes.

## Touch-set & Test Plan

| File                                     | Why                                             |
| ---------------------------------------- | ----------------------------------------------- |
| `src/polka/preview/previewStore.ts`      | open / close, opener, layers mounted            |
| `src/polka/preview/previewBook.ts`       | the live book as the kit's `Book`               |
| `src/polka/preview/previewFace.ts`       | the kit's `face` for the live book              |
| `src/polka/preview/PreviewPage.tsx`      | a page as the editor's spread prints            |
| `src/polka/preview/PreviewLayer.tsx`     | the layer, lazy                                 |
| `src/polka/preview/PreviewOpen.tsx`      | `Preview` + `mountPreview`, inert, keys, focus  |
| `src/polka/preview/preview.css`          | the fixed box                                   |
| `src/polka/preview/previewTestApi.ts`    | `window.__polkaPreview`                         |
| `src/polka/preview/*.test.ts(x)`         | unit: store, book, face/page, layer, test API   |
| `src/polka/kitShelf.ts`                  | door lines                                      |
| `src/polka/kitShelf.test.ts`             | door resolves                                   |
| `src/polka/mountPolka.tsx`               | seam line                                       |
| `scripts/check-polka-tree.mjs`           | gate: `KIT_SHELF_MODULES`, `KIT_SHELF_ALLOW_RE` |
| `scripts/check-polka-tree.test.mjs`      | the gate's lines                                |
| `uikit/src/frame/Preview/Preview.tsx`    | decision 9                                      |
| `uikit/src/shelf/PreviewBook/preview.ts` | decision 9                                      |
| `e2e/polka-preview.spec.ts`              | V1–V6                                           |
| `docs/roadmap/P5/polka-preview.md`       | item                                            |

- Reuse: kit `mountPreview`, `Preview`; `src/shelf` `bookOf`/`spreadsOf`/`photoOf`/`ownerOf`/`pageOf`; `PageFace`,
  `SpreadView`, `useTierPreviewUrl`.
- e2e: happy V1–V3, interact V4–V5, faces V6; empty = a book with no Front photo (unit).
