## Implementation

- [ ] 1. `openedSpreads`: a page card's slot spans its frames clipped to the page (M296); unit in `bookData.test.ts`.
- [ ] 2. `site.css` Newsreader faces and `CHROME_FACES` Newsreader files + licence (M295); unit in `vite-site-viewer-manifest.test.mjs`.
- [ ] 3. e2e `polka-site-reader-phone.spec.ts`: phone and 1440 reader against the kit's live `personal-site`.

## Manual test scenarios

1. `site.html?books=8` at 390 × 844: Open on Ruby → the page stands in the middle with the strip and label close under it (scale under 1), title in Newsreader italic.
2. `site.html?books=8` at 1440 × 900: Enter → `Ruby` in Newsreader, commands beside it; 1024 × 768 reader unchanged.
