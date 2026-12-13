## Implementation

- [x] 1. User-visible `Photobooks` → `Polka` in editor, export, print, filmstrip and Cloudflare strings; unit asserts updated (`HostingSection.test.tsx`, `provision.test.ts`, `exportSiteText.test.ts`, `printText.test.ts`)
- [x] 2. Site defaults: title `Polka`, lead `Books by {author}.`, placeholder `Polka` (`siteModel.test.ts`, `buildSiteTree.test.ts`, `SiteSettingsSection.test.tsx`)
- [x] 3. Tab title: `bookTabTitle.ts` + `EditorShell` install (`bookTabTitle.test.ts`); `index.html` / `site.html` titles
- [x] 4. Polka icons in `public/` + `index.html` links (`e2e/library-screens.spec.ts`)
- [x] 5. e2e: `library-screens` pins tab titles and favicon link; the product e2e files in the touch-set updated

## Manual test scenarios

1. Start screen: tab `Polka` with the Polka icon; Welcome reads "Welcome to Polka": OK (covered by `e2e/library-screens.spec.ts` "Polka names the tab and the icon…"; manual-qa blocked at welcome: header intercepts `start-session`, harness issue).
2. Open a book: tab reads `<book title>, Polka`; back to the library: `Polka`: OK (covered by the same e2e; manual-qa blocked as above).
3. Settings → Site with no values: title placeholder `Polka`; author "Ann" → intro placeholder `Books by Ann.`: OK (covered by `e2e/site-settings.spec.ts`; manual-qa blocked as above).
