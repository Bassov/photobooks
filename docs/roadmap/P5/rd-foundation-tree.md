# rd-foundation-tree

Tag: lite
Milestone: P5
Title: Bug: /next-roadmap-item rd-foundation-tree
Status: done

## Scope

Redesign program stage `rd-foundation`, item F1 (Owner 2026-12-05): the new kit tree `uikit/next/` beside the old kit, kit only. Design: the Studio hand-off `rd-foundation` and the Designer spec (sections 1, 2, 3, 6, 7). Owner decision D8 (2026-12-05): the new kit has no interface size (no `?ui=`, no `--ui-scale`, no zoom).

- [ ] `uikit/next/` (`index.html`, `src/`, `public/`) built by a second Vite build (`uikit/vite.next.config.ts`) into `<outDir>/next/`; one `uikit/scripts/build.mjs` over Vite's `build()` runs the old build (with `emptyOutDir`) then the new one, so `pnpm uikit:build` and `pnpm uikit:build:deploy` produce both kits; `uikit/tsconfig.json` includes `next/src`
- [ ] `scripts/assert-uikit-in-dist.mjs` (+ test) also requires `dist/uikit/next/index.html`, its `assets/kit.js` and `fonts/OFL-SchibstedGrotesk.txt`
- [ ] Tokens in one file (Studio `core/tokens.css` + `--hair`, `--fill` + the Foundation `:root` block, values unchanged); type roles; the 14 font files (nine woff2, `fonts.css`, three OFL texts, `LICENCES.md`) in `public/fonts/`, nothing inlined or fetched; `core/brand.js` copied unchanged; favicons and mark with relative paths
- [ ] Kit bar (logo + "UI kit", Screens, Components, Walkthrough, Archive; the last two open the old kit), hash router with the old grammar (`#/`, `#/screen/<id>`, `#/feature|f/<slug>`, `#/full/<id>`, `#/components[/<section>]`, `#/credits`) and `?scenario=` passed to pages, tab titles, the unknown-page state; index, components, credits, feature, screen and full-view pages as separate placeholder files for F2/F10/F11; `src/ui/<Name>/` and the components-page `import.meta.glob` of `sections/` created empty
- [ ] `e2e/kit-next-tree.spec.ts` covers spec section 7 `kit-next-tree`: both kits build and the old `index.html` is unchanged; fonts load from `./fonts/`, three families in `document.fonts`, no request leaves the origin, licences beside the fonts; favicons resolve; titles; tokens read from `:root` equal section 1; no import crosses `uikit/src` ↔ `uikit/next/src`
- **Browser check:** `uikit/dist/next/index.html` from `file://` and `/uikit/next/` on the preview: the bar, the unknown-page state for `#/feature/nope`, fonts in Schibsted Grotesk; old `/uikit/` unchanged
- **Done when:** both builds green, old `uikit/dist/index.html` sha256 equal before and after (in the PR body), the e2e above green, `uikit/src/**` and `uikit/scripts/qa.mjs` untouched, no Tailwind / cva / lucide in the new tree
