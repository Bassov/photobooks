## Implementation

- [x] 1. Idle prefetch module `src/editor/prefetchEditorOpening.ts` + unit test; call sites in `FirstRunScreen` (library chosen) and `BooksScreen` (`src/editor/prefetchEditorOpening.test.ts`, b9746ac92).
- [x] 2. `public/_headers`: `/assets/*` immutable; `vite.e2e-preview.config.ts` mirrors it on the e2e server (`playwright.config.ts`) (`e2e/polka-open-slow-network.spec.ts`, b9746ac92).
- [x] 3. `e2e/polka-open-slow-network.spec.ts` (frame-budget gate): 1 s latency after idle, editor within 500 ms; fails on main (1,085 ms), passes here (90 ms).

## Manual test scenarios

1. Fresh browser, choose the library folder, wait idle: the five files appear as prefetch requests; then 1 s latency and choose a photo folder: the editor opens with no worker or font request on the network.
2. Library already open (Books screen): the same prefetch runs once on its mount.
