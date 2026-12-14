# polka-unsupported

Tag: lite
Milestone: P5
Title: Bug: /next-roadmap-item polka-unsupported
Status: done

## Scope

Source: Designer Spec `rd-prod-w1` §7 (P06), §2, §10 (Owner Q-44, 2026-12-13). UI ref `uikit#/feature/unsupported-browser` C01–C07. After P03 `polka-ui-switch` (#1125) and P04k `polka-start-kit` (#1124).

- [x] `src/polka/screens/unsupported.tsx` stops being the `NotRebuilt` stand-in and shows the kit's `UnsupportedScreen` unchanged: one screen, three texts (D10.5). `reason` = `other`, `no-api`, or `phone` (the product's `mobile`); `insecure-context` and `nested-frame` keep today's mapping to a variant. `browser` = the name from `getBrowserSupport()` (absent → the kit's "not known" sentence, C04). `onReload` = `reloadUnsupportedPage`; `shareUrl` = `UNSUPPORTED_SHARE_URL`. No bar menu.
- [x] Unit test: the links from `CHROMIUM_BROWSERS` and `CHROME_DOWNLOAD_URL` equal the kit's addresses.
- **Done when:** `e2e/polka-unsupported.spec.ts`, each case compared with `/uikit/#/full/unsupported-browser?scenario=<name>&still=1` in the same test: U1 each of the three variants (forced as `e2e/library-screens.spec.ts` does: no folder dialog, a Firefox UA, a phone UA) equals its kit scenario (rects within 0.5 px, words, links) at 1440 × 900; U2 `phone` and `other` at 390 × 844, `no-api` at 880 × 900 (C05–C07); U3 `Copy link` writes the address and reads `Link copied` for 1.8 s, the button's width unchanged; U4 `Reload` reloads; U5 focus order: the links in the text, then the buttons. `pnpm typecheck`, `pnpm test`, `pnpm deps`, `pnpm knip` green.
- **Hard nos:** no interface size in the new tree (D8: no `?ui=` scale, `--ui-scale`, zoom checks); no Cyrillic gap (D9); no `uikit/**` edit, no `data-testid` in kit files; no old e2e spec edited or removed; `src/polka/kitStart.ts`, `kit.ts`, `PolkaApp.tsx`, `src/editor/**` unchanged.
- **Browser check:** `/?ui=polka` in Firefox (or with the folder dialog removed, or a phone UA) shows the kit's unsupported screen for that variant; `Copy link` and `Reload` work.
- **UI kit:** `uikit/src/start/UnsupportedScreen` (unchanged).

## Done note

The stand-in's `.po-root` padding and centring would shift the kit's Start, so `src/polka/screens/unsupported.css` lets the root fill the window on this surface (Spec §5 A06: the product's root is the window); `src/polka/PolkaApp.test.tsx` drops its stand-in case for `unsupported`. The kit's loose prints are demo data and stay out (P04 owns the product's prints); the e2e compares every other part. Stryker's sandbox reads `src/polka` as NoCoverage (the kit's `react-aria`); `--inPlace` on the screen: 15/15 killed.
