# rd-shelf-r59-zoom-fit-focus

Tag: lite
Milestone: P5
Title: Bug: /next-roadmap-item rd-shelf-r59-zoom-fit-focus
Status: done

## Scope

- [ ] Round 59 of `rd-shelf` (Designer parity 2026-12-07, NOT PASS), kit only, `uikit/next/` only. M195: in the reader zoom (`site-lightbox`, any zoomed state; the same reader in `site-preview-mode`) pressing `Fit` with the pointer leaves focus on BODY because `.ps-zoom-fit` goes away with the zoom bar, so → does not turn the page and Esc does not close the book. When the zoom bar goes away holding focus, focus moves to `.ps-reader-front` (as the zoom bar itself already does); every other path in `shelf/site/**` that hides a focused control (Play / full-screen bar, map, preview layer) gets the same fix or is listed in the PR as left out with a reason.
- Lanes: `uikit/next/src/shelf/**` and the `e2e/kit-next-shelf-*` specs.
- **Done when:** a shelf e2e spec zooms in, clicks `Fit` with the pointer, then: `document.activeElement` is inside the reader, → changes the counter, Esc closes the book; the same in `site-preview-mode` (Esc by layers). Every `kit-next-shelf-*` spec stays green.
- **Browser check:** `/uikit/next/#/full/site-lightbox`: `+`, click `Fit`, → turns the page, Esc closes the book.
