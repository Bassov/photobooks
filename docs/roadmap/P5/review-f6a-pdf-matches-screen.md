# review-f6a-pdf-matches-screen

Tag: feature
Milestone: P5
Title: Bug: /next-roadmap-item review-f6a-pdf-matches-screen
Status: done

## Scope

Outside code review, finding 6 (tone and WebP parts; verifier section "## 6." holds): the print PDF ignores `frame.adjust` (Brightness / Contrast / Saturation), so a photo at Saturation 0 prints in colour, and the painter embeds only JPEG / PNG, so a WebP photo prints as an empty frame and is listed as skipped. The PDF must print what the editor shows, through the same `adjustFilter` mapping the canvas and DOM use (no second formula).

- [ ] Adjusted frames print through `adjustFilter` (rasterized in the PDF worker, OffscreenCanvas)
- [ ] WebP (any file pdf-lib cannot embed but the browser decodes) prints instead of being skipped
- [ ] Unadjusted JPEG / PNG keep their original bytes (no re-encode)
- [ ] e2e repro that fails on main: Saturation −100 prints grey (sampled R = G = B within 2); a WebP photo prints (not skipped, image present)
- **Browser check:** the painter bundled in a Chromium page (e2e `pdf-matches-screen`): grey JPEG print, WebP print
- **Done when:** the two e2e tests fail on main and pass; a unit test pins original bytes for unadjusted JPEG / PNG
- **Hard nos:** no `uikit/**`; site captions (review-f6b) and HEIC are out; lane files of review-f4, craft-flag-stores-a, review-f6b untouched; no interface-size or design changes
