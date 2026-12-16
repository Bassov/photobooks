# review-f6c-heic-print

Tag: feature
Milestone: P5
Title: Bug: /next-roadmap-item review-f6c-heic-print
Status: done

## Scope

Outside review finding 6 (HEIC part, FV2-2b): a placed HEIC photo goes through the PDF painter's generic fallback (`rasterizePhoto`, `createImageBitmap`). Where the browser decodes it, it prints; where it does not, the painter leaves the frame as blank paper and the Print dialog lists it as skipped only after the PDF is written. The check before export (worker `check`, Print dialog and Finish rows) says nothing. Fix: the worker check probes every placed photo (and the front cover photo) that is not a JPEG or PNG with the same browser decode the painter uses and reports the ones that do not decode as a new preflight rule, by page and file name.

- [x] Test: a book with a placed HEIC photo the test runtime cannot decode → the worker check posts an `asset-unreadable` row naming the file and its page; fails on main.
- [x] Test: when decode succeeds (stubbed decoder), the HEIC photo is embedded in the PDF and not listed as skipped.
- [x] JPEG/PNG/WebP export unchanged (review-f6a tests untouched and green).
- [x] Every caller that turns a placed photo into print pixels listed in the PR body (`paintBookPdf`, `paintCoverPdf` via `embedPhotos`).
- **Browser check:** none (worker check + painter covered by unit tests; the Finish row's file name needs `src/polka/finish/useCheck.ts` to carry it, a redesign lane).
