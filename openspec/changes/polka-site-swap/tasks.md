## Implementation

- [x] 1. `site.html` loads the shelf bundle; `shelf.html` and its entry removed (`vite.config.ts`)
- [x] 2. Old entry closure removed: `src/site/main.tsx`, `startSite.tsx` (+ test), `sampleShell.ts`
- [x] 3. Public URLs in built CSS are relative, so the faces' lazy stylesheet finds its fonts in a written site
- [x] 4. e2e `polka-site-output.spec.ts`: X1 export served (SH01 parts, open / turn / zoom), X2 no three.js / `siteSystem`, X3 publish tree + deletes, X4 republished site without `design`, X5 cropped frame
- [x] 5. Shelf specs and `importBoundary.test.ts` follow the entry; `site-crop-srcset` names the new reader

## Manual test scenarios

1. Export the painter fixture into a folder, serve it: the shelf shows the book; Enter opens it, → turns, `+` zooms.
   OK — driven by `e2e/polka-site-output.spec.ts` X1 (served export, no failed request, no console error); manual-qa cannot pick an export folder headlessly.
