# polka-site-old-out

Tag: lite
Milestone: P5
Title: Bug: /next-roadmap-item polka-site-old-out
Status: done

## Scope

- [ ] rd-prod-w8 §8 P49c: remove every `src/site/**` file outside the import closure of `src/editor/SitePreview.tsx`, `src/site/export/**` and `src/render/coverTitleFace.ts` (plus the other external importers: `src/shelf/**`, `src/polka/preview/**`, `src/publish/**`, `src/editor/{export,publish}/**`). P49b already removed `SiteApp`, `SiteHome`, `loadBook`, `sampleShell`, `shelf.ts`, `book/Book3D.tsx`, `book/book3dGl.ts`, `book/afterLoadIdle.ts`; `SiteLightbox`, `ShareButton`, `useSwipeBack`, `swipeBack`, `book/glWanted.ts` are imported by `SiteRoom` and stay with it until P51 (Designer decision: the old editor keeps its Preview). Left outside the closure: `src/site/site.css` (the old entry's sheet). Remove the old specs `site-final`, `site-lightbox`, `site-viewer`, `site-reader-gl`, `site-room-parity`, `static-export-viewer`, `site-cover-title-font` and `e2e/fixtures/shelfPerf.ts` (used by nothing else). `package.json` unchanged (three stays for `SiteRoom`).
- **Browser check:** none (removal only); `polka-site-output`, `csp-connect`, `site-crop-srcset`, `site-preview-mode`, `stale-chunk` green unedited.
