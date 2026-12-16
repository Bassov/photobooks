## Decisions

1. `renderSitePage` is a pure string writer (no React, no DOM): today's head (+ `assets.icons`), `#site-root.pk-site`
   with the kit's `pageMarkup`, `<noscript><div class="pk-site is-doc">` + `noScriptMarkup` on every page, `#site-data`.
2. Exports stay on the old viewer until P49b (its hydration would mismatch the new body): the old React writer moves
   byte-identical to `renderOldSitePage.tsx`, still `buildSiteTree`'s and `sampleShell`'s default. Shared head facts
   live in `pageHead.ts`, so the export worker never loads the kit; `SITE_THEME`, `bookPageTitle` join `siteModel.ts`.
3. Security: texts and `href`s go through the kit's `esc` and the head's escape; links through `pageHref`; no inline
   style, no script but `#site-data` (escaped `<`).
4. UI: no new token; the look is the kit's `noscript.css` and tokens. `site.css` adds w8-1 2.1's rule plus
   `will-change: transform` (else Chromium latches the wheel on the fixed root's layer, H5).
5. `headSlot` (first in `mountSite`, same task as `mountShelf`): removes the written `.ps-app` (the kit appends, never
   adopts), then sets the tab title from `.ps-app.is-reading` and `.ps-label-title`.
6. `knip.json`: one `!` entry for `renderSitePage.tsx` until P49b imports it.

## Touch-set & Test Plan

- Files: `src/site/{renderSitePage,renderOldSitePage}.tsx`, `src/site/{pageHead,siteModel,sampleShell}.ts`,
  `src/site/export/buildSiteTree.ts`, `src/shelf/slots/head.ts`, `src/shelf/site.css`, `knip.json` (gate config,
  decision 6); import-only: `startSite.test.tsx`, `buildSiteTree.pbt.test.ts`.
- Reuse: kit `pageMarkup`, `noScriptMarkup`; `bookOf`, `ownerOf`, `makeHrefOf`, `pageHref`.
- Tests: `renderSitePage.test.tsx` (+ snapshot; H3, H7, H8), `.node.test.ts` (H2), `slots.test.ts`; old tests moved to
  `renderOldSitePage.test.tsx`. e2e `polka-site-noscript.spec.ts`: H1 (kit SH19/SH22, §2.4, paint), H5, H6, H7, H9+H4.
