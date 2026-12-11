## Decisions

1. `core/arrival.ts` is a module-level store with no imports, so the site (L5) can share it.
2. The hold rule (Spec 2.3) lives in `arrival` as pure helpers (`holdOf`, `failHeld`: internal names for Spec 2.1's `hold`), so `Site`'s `late` (L5) reuses it.
3. `Picture`, `PictureHold` (context) and `groundOf` live in `Picture.tsx`. `Picture` reads `arrival` through `useSyncExternalStore` and renders no `src` while held or failed (no request, no broken sign).
4. The under picture stays until the main one's opacity `transitionend` (at once when still).
5. The pair's positioning CSS uses `:where()`, so a place's own class wins.
6. The Picture unit test is `Picture.test.ts` (`createElement`): the root vitest include takes `uikit/next/src/**/*.test.ts` only, and `vite.config.ts` is outside this lane.
7. `pictureFade` is a Playwright option (default `false`); `photoNet`'s rules live in `samplePhotos.ts` and the `sampleHost` route consults them.

## Touch-set & Test Plan

| File                                        | Why                               |
| ------------------------------------------- | --------------------------------- |
| `uikit/scripts/demo-book-data.mjs`          | carry `tone`                      |
| `uikit/next/src/sample/thailand.data.ts`    | generated                         |
| `uikit/next/src/core/arrival.ts`            | new                               |
| `uikit/next/src/core/arrival.test.ts`       | unit                              |
| `uikit/next/src/ui/Picture/Picture.tsx`     | new                               |
| `uikit/next/src/ui/Picture/Picture.css`     | new                               |
| `uikit/next/src/ui/Picture/Picture.test.ts` | unit                              |
| `e2e/fixtures/coverage.ts`                  | `pictureFade`, `photoNet` fixture |
| `e2e/fixtures/samplePhotos.ts`              | `photoNet` rules                  |

- Reuse `sample/photos.ts` `sampleOf`; tokens `--t-move`, `--ease-out`, `--table`. Tests: the two unit files; e2e `test:e2e:changed` + kit specs (no new e2e: nothing renders `Picture`).
