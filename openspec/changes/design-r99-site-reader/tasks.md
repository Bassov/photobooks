## Implementation

- [x] 1. `openedSpreads`: a page card's slot spans its frames clipped to the page (M296); unit in `bookData.test.ts`.
- [x] 2. `site.css` Newsreader faces and `CHROME_FACES` Newsreader files + licence (M295); unit in `vite-site-viewer-manifest.test.mjs`.
- [x] 3. e2e `polka-site-reader-phone.spec.ts`: phone and 1440 reader against the kit's live `personal-site`.

## Manual test scenarios

1. `site.html?books=8` at 390 × 844: Open on Ruby → the page stands in the middle with the strip and label close under it (scale under 1), title in Newsreader italic.
2. `site.html?books=8` at 1440 × 900: Enter → `Ruby` in Newsreader, commands beside it; 1024 × 768 reader unchanged.

- 1 OK (manual-qa probe, 390 × 844 touch): `Ruby` 34 wide at 178, Newsreader italic loaded, `.ps-rd-cam` scale 0.8918, no page scroll; geometry vs kit in `e2e/polka-site-reader-phone.spec.ts` (3/3).
- 2 OK by e2e: the manual-qa CLI is blocked at the editor's welcome screen; `polka-site-reader-phone.spec.ts` M295 (1440: `Ruby` 36 at 702, commands 750, scale 1, kit = product) and `polka-site-reader.spec.ts` (66/67 then R8 F2 fixed, 3/3) pass.
