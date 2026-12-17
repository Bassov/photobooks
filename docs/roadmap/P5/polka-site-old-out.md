# polka-site-old-out

Tag: lite
Milestone: P5
Title: Bug: /next-roadmap-item polka-site-old-out
Status: done

## Scope

- [x] rd-prod-w8 §8 P49c: remove every `src/site/**` file outside the import closure of `src/editor/SitePreview.tsx`, `src/site/export/**` and `src/render/coverTitleFace.ts` (plus the other external importers: `src/shelf/**`, `src/polka/preview/**`, `src/publish/**`, `src/editor/{export,publish}/**`). P49b already removed `SiteApp`, `SiteHome`, `loadBook`, `sampleShell`, `shelf.ts`, `book/Book3D.tsx`, `book/book3dGl.ts`, `book/afterLoadIdle.ts`; `SiteLightbox`, `ShareButton`, `useSwipeBack`, `swipeBack`, `book/glWanted.ts` are imported by `SiteRoom` and stay with it until P51 (Designer decision: the old editor keeps its Preview). Left outside the closure: `src/site/site.css` (the old entry's sheet), removed. `package.json` unchanged (three stays for `SiteRoom`).
- [x] The old specs stay: P49b already rewrote `site-final`, `site-lightbox`, `site-viewer`, `site-reader-gl`, `site-room-parity`, `static-export-viewer` (and `e2e/fixtures/shelfPerf.ts`) to drive the new shelf on `site.html` (its frame-budget gates, reader, exported viewer), and `site-cover-title-font` drives the old editor's Preview, which stays until P51. Their old-viewer tests are already gone; removing the files would drop live coverage (and the ratchet's `test-file-deleted` rule blocks it).
- **Browser check:** none (removal only); `polka-site-output`, `csp-connect`, `site-crop-srcset`, `site-preview-mode`, `stale-chunk` green unedited.
