## Implementation

- [x] 1. User-visible `Photobooks` → `Polka` in editor, export, print, filmstrip and Cloudflare strings; unit asserts updated (`HostingSection.test.tsx`, `provision.test.ts`, `exportSiteText.test.ts`, `printText.test.ts`)
- [x] 2. Site defaults: title `Polka`, lead `Books by {author}.`, placeholder `Polka` (`siteModel.test.ts`, `buildSiteTree.test.ts`, `SiteSettingsSection.test.tsx`)
- [x] 3. Tab title: `bookTabTitle.ts` + `EditorShell` install (`bookTabTitle.test.ts`); `index.html` / `site.html` titles
- [x] 4. Polka icons in `public/` + `index.html` links (`e2e/library-screens.spec.ts`)
- [x] 5. e2e: `library-screens` pins tab titles and favicon link; the product e2e files in the touch-set updated

## Manual test scenarios

1. Start screen: tab `Polka` with the Polka icon; Welcome reads "Welcome to Polka".
2. Open a book: tab reads `<book title>, Polka`; back to the library: `Polka`.
3. Settings → Site with no values: title placeholder `Polka`; author "Ann" → intro placeholder `Books by Ann.`
