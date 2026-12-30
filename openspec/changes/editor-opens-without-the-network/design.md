## Decisions

1. `<link rel="prefetch">` per file, appended once per page in `requestIdleCallback` (timer fallback) when Start knows the library (`FirstRunScreen` step `library-chosen`, `BooksScreen` mount). URLs come from `?worker&url` imports of the four worker entries: Vite builds the same chunk as `new Worker(new URL(...))`, so the names match without touching the factories.
2. Worker files are prefetched without `crossorigin`; a CORS-mode copy is not reused by a module worker's request (measured). The cover italic is prefetched `as="font" crossorigin`, as a font load asks.
3. Chrome revalidates a `no-cache` / `max-age=0` copy before a worker uses it (one round trip, no gain), so hashed `/assets/*` are served `public, max-age=31536000, immutable` (`public/_headers`). Security: only cache policy changes; COOP/COEP/CSP lines untouched; hashed names make a stale copy impossible.
4. The e2e server is `vite preview --config vite.e2e-preview.config.ts`: `vite.config.ts` merged with a preview middleware that sets the `_headers` `/assets/*` Cache-Control (sirv keeps a header set before it).
5. The e2e delays requests with CDP `Network.emulateNetworkConditions` (latency 1 s): `page.route` turns Playwright's HTTP cache off, so it would delay cached files too.

## Touch-set & Test Plan

| File                                                             | Why                                                      |
| ---------------------------------------------------------------- | -------------------------------------------------------- |
| `src/editor/prefetchEditorOpening.ts`                            | the idle prefetch                                        |
| `src/editor/prefetchEditorOpening.test.ts`                       | unit: files, link form, once, idle                       |
| `src/polka/start/FirstRunScreen.tsx`                             | call site (library chosen)                               |
| `src/polka/start/BooksScreen.tsx`                                | call site (library open)                                 |
| `public/_headers`                                                | `/assets/*` immutable                                    |
| `vite.e2e-preview.config.ts`                                     | e2e preview with the deploy's asset Cache-Control        |
| `playwright.config.ts`                                           | webServer uses that config (gate config: the e2e server) |
| `tsconfig.node.json`                                             | typechecks the new config                                |
| `e2e/polka-open-slow-network.spec.ts`                            | Done-when gate (frame-budget, 500 ms)                    |
| `e2e/polka-csp-connect.spec.ts`, `e2e/polka-sample-gate.spec.ts` | read only the `/*` rule of `_headers`                    |

- Reuse: `stubPicker` / `folder` fixtures, `smoothJpeg`.
- Tests: unit above; e2e new spec (fails on main: 1,085 ms), `polka-first-photo-open.spec.ts` unchanged.
