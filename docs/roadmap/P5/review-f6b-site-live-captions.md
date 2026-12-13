# review-f6b-site-live-captions

Tag: lite
Milestone: P5
Title: Bug: /next-roadmap-item review-f6b-site-live-captions
Status: done

## Scope

Outside review finding 6 (live captions part): `siteBook` in `src/site/export/buildSiteTree.ts` reduces every asset record to `{}`, so a live text frame (`{caption}`, `{title}`, `{date}`, `{camera}` anchored to a photo) resolves to an empty string on the published site while the editor and the PDF show the text. Fix: resolve live (`template`) text frames to static text at export with the existing `resolveTextContent` (no second resolver), and keep the stripped asset records (no file names, paths or metadata reach the site).

- [ ] Test on the built site tree: a spread with a text frame live-bound to `{caption}` of a captioned photo → the exported book page data and HTML carry the caption; fails on main, passes after.
- [ ] Test: the exported site book keeps asset records as `{}` (no file names, paths, captions as asset fields).
- [ ] Every other caller of `resolveTextContent` / `photoValues` on the site path checked; the PR body lists them.
- **Browser check:** none (export path; covered by the built-site-tree test).
