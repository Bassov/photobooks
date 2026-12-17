## Decisions

1. `site.html` keeps its title and description; its script is `/src/shelf/main.ts`, its root `.pk-site` (as `shelf.html` had). The `shelf` entry and `shelf.html` go; `siteViewerManifestPlugin('site')` now lists the shelf bundle, so `startExportSite` / `startPublish` write it unedited (R4, R5).
2. `src/site/main.tsx`, `startSite.tsx` (+ test) and `sampleShell.ts` leave: nothing reaches them once the entry is gone (`knip --production`). The rest of the old tree stays for P49c.
3. `renderBuiltUrl`: public files in built CSS are relative (`url(../fonts/…)`), so the faces' lazy `CoverView.css` finds its fonts under `viewer/`; `assets/../fonts/` is `/fonts/` in the app.
4. `src/publish/importBoundary.test.ts` follows the new entry and skips `new URL('.', base)` (a directory, not a module). Test-only.
5. Security: no new network, worker, blob or CSP surface; export/publish code is unchanged; relative CSS URLs stay same-origin.
6. UI: N/A — no new UI; the kit shelf is reused as-is (no tokens or primitives added).

## Touch-set & Test Plan

- Files: `site.html`, `shelf.html` (deleted), `vite.config.ts`, `src/site/main.tsx`, `src/site/startSite.tsx`, `src/site/startSite.test.tsx`, `src/site/sampleShell.ts` (deleted), `src/publish/importBoundary.test.ts`, `e2e/polka-site-output.spec.ts` (new), `e2e/polka-site-shelf.spec.ts`, `e2e/polka-site-reader.spec.ts`, `e2e/polka-site-noscript.spec.ts` (`/shelf.html` → `/site.html`), `e2e/site-crop-srcset.spec.ts` (reader locator), `openspec/changes/polka-site-swap/specs/site-viewer/spec.md` (delta), `docs/roadmap/P5/polka-site-swap.md` (Done note).
- Reuse: `e2e/fixtures/siteExport.ts`, `paintProbe`; the fake R2 and static server of `in-app-publish` / `static-export-viewer`.
- Tests: e2e X1–X5 in `polka-site-output.spec.ts`; X6 `csp-connect` unedited.
