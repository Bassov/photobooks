## Decisions

1. Strings only: each user-visible `Photobooks` becomes `Polka`; identifiers stay. The Cloudflare token names follow (`Polka setup`, `Polka · <host>`); nothing matches on them.
2. Tab title: `src/editor/bookTabTitle.ts` — pure `bookTabTitle(title)` (unit-tested alone) plus `installBookTabTitle()`, store-to-DOM glue that writes `document.title` on change and restores `Polka` on cleanup. `EditorShell` (mounted only with a book open) installs it; `EditorFrame` / `bookStore` untouched.
3. Icons: the six kit files copied byte-identical into `public/`, with the kit's `<link>` lines in `index.html`.
4. No new tokens or primitives: words and icons only.

## Touch-set & Test Plan

| Path                                          | Why                                                  |
| --------------------------------------------- | ---------------------------------------------------- |
| `index.html`                                  | title, icon links                                    |
| `site.html`                                   | fallback title                                       |
| `public/favicon.ico`                          | kit icon                                             |
| `public/favicon.svg`                          | kit icon                                             |
| `public/apple-touch-icon.png`                 | kit icon                                             |
| `public/icon-192.png`                         | kit icon                                             |
| `public/icon-512.png`                         | kit icon                                             |
| `public/site.webmanifest`                     | kit manifest                                         |
| `src/editor/HostingSection.tsx`               | words                                                |
| `src/editor/HostingSection.test.tsx`          | asserts                                              |
| `src/editor/HostingSetup.tsx`                 | words                                                |
| `src/editor/HostingSetup.test.tsx`            | asserts                                              |
| `src/editor/hostingSetupModel.ts`             | words                                                |
| `src/editor/InterfaceSettingsSection.tsx`     | words                                                |
| `src/editor/LibraryMark.tsx`                  | mark                                                 |
| `src/editor/LibraryBar.test.tsx`              | asserts                                              |
| `src/editor/LibraryScreen.tsx`                | words                                                |
| `src/editor/SettingsScreen.tsx`               | words                                                |
| `src/editor/SiteSettingsSection.tsx`          | placeholders                                         |
| `src/editor/SiteSettingsSection.test.tsx`     | asserts                                              |
| `src/editor/SitePreview.test.tsx`             | asserts                                              |
| `src/editor/StaleChunkBoundary.tsx`           | words                                                |
| `src/editor/StaleChunkBoundary.test.tsx`      | asserts                                              |
| `src/editor/UnsupportedBrowserScreen.tsx`     | words                                                |
| `src/editor/unsupportedScreenModel.ts`        | words                                                |
| `src/editor/unsupportedScreenModel.test.ts`   | asserts                                              |
| `src/editor/WelcomeScreen.tsx`                | words                                                |
| `src/editor/WelcomeScreen.test.tsx`           | asserts                                              |
| `src/editor/filmstripDropFolder.ts`           | status                                               |
| `src/editor/EditorShell.tsx`                  | install tab title                                    |
| `src/editor/bookTabTitle.ts`                  | tab title                                            |
| `src/editor/bookTabTitle.test.ts`             | tab title                                            |
| `src/editor/export/exportSiteText.ts`         | errors                                               |
| `src/editor/export/exportSiteText.test.ts`    | asserts                                              |
| `src/editor/export/ExportSiteDialog.test.tsx` | asserts                                              |
| `src/editor/export/exportSiteRun.test.ts`     | default title assert (test only; the run file stays) |
| `src/editor/print/printText.ts`               | errors                                               |
| `src/editor/print/printText.test.ts`          | asserts                                              |
| `src/editor/print/PrintDialog.test.tsx`       | asserts                                              |
| `src/site/siteModel.ts`                       | site defaults                                        |
| `src/site/siteModel.test.ts`                  | asserts                                              |
| `src/site/renderSitePage.test.tsx`            | asserts                                              |
| `src/site/export/buildSiteTree.ts`            | default title                                        |
| `src/site/export/buildSiteTree.test.ts`       | asserts                                              |
| `src/site/export/buildSiteTree.pages.test.ts` | asserts                                              |
| `src/publish/provision.ts`                    | token names                                          |
| `src/publish/provision.test.ts`               | asserts                                              |
| `e2e/library-screens.spec.ts`                 | tab title + favicon pin                              |
| `e2e/filmstrip.spec.ts`                       | words                                                |
| `e2e/print-dialog.spec.ts`                    | words                                                |
| `e2e/site-preview-mode.spec.ts`               | words                                                |
| `e2e/site-settings.spec.ts`                   | words                                                |
| `e2e/static-export.spec.ts`                   | words                                                |
| `e2e/design-r10-library.spec.ts`              | words                                                |
| `e2e/design-tokens.spec.ts`                   | words                                                |
| `e2e/burn-in-smoke.spec.ts`                   | words                                                |
| `src/editor/publish/startPublish.test.ts`     | asserts                                              |
| `src/editor/browserSupport.ts`                | comment                                              |
| `src/site/siteInput.ts`                       | comment                                              |
| `src/site/export/types.ts`                    | comment                                              |

`e2e/kit-*` specs drive the frozen `/uikit/archive/` kit and keep its `Photobooks` text.

- Reuse: `displayBookTitle`, `subscribeBookStore` / `getBookStoreSnapshot`.
- Tests: unit `bookTabTitle.test.ts`; updated string asserts. e2e `library-screens`: empty (start screen tab `Polka`, favicon link, icons served), happy (open book tab `<title>, Polka`), interact (leave the book: `Polka`).
