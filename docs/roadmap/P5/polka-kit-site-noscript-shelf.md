# polka-kit-site-noscript-shelf

Tag: feature
Milestone: P5
Title: Bug: /next-roadmap-item polka-kit-site-noscript-shelf
Status: done

## Scope

KH6 of `rd-prod-w8-1` (addendum to `rd-prod-w8` §3 lane `kit-shelf`): the kit's no-script shelf scenarios SH22–SH25
and SH28 (§3), on the existing page `personal-site`, mounting KH5's `noScriptMarkup` through `hold: "noscript"`.
Only the files below and `e2e/kit-next-shelf-noscript.spec.ts`. Off limits: `src/**`, `scripts/check-polka-tree.mjs`,
`src/polka/kit*.ts`, `.dependency-cruiser.cjs`, `knip.json`, `uikit/scripts/qa.mjs`, `uikit/src/ui/**`,
`uikit/src/shelf/PreviewBook/**`, `uikit/src/{masters,settings,design,finish,book}/**`. SH26, SH27, SH29 are KH7.

- [ ] `scenarios/personal-site/22-noscript-phone.tsx` (`No script, phone`, `Boxed` 390 × 844, eight),
      `23-noscript-one.tsx` (`No script, 1 book`), `24-noscript-hundred.tsx` (`No script, 100 books`),
      `25-noscript-none.tsx` (`No script, no books`), `28-noscript-long.tsx` (`No script, long titles`: `Boxed`
      390 × 844, two books of the hundred by value in one module-level array, retitled
      `Scotland, the north coast, with the tent and both dogs` (2017) and `Камчатка, август` (2016)).
- [ ] `pages/rd-shelf.ts`: the five names after `"No script", // SH19`.
- [ ] `scenarios/shelf-limit/04-nineteen-noscript.tsx`, `05-twenty-noscript.tsx`: hidden check scenarios (19 and
      20 books of the hundred, scripts off) for the `19 → one column, 20 → is-long` check; the five SH files cannot
      hold 19 or 20 books.
- **Browser check:** `e2e/kit-next-shelf-noscript.spec.ts`: §2.4 for SH22 and SH24 (columns, 25 rows, footer
  1355.8, root `scrollHeight` 1419, a wheel turn scrolls the root); SH23 one row, tick 18; SH25 equal to SH18's line
  box, no `ol`; SH28 title 1 on two lines from x 34, tick at the first line, the year after the last word on line
  two, nothing cut (paint); 19 → one column, 20 → `is-long`; pointer underline `rgb(18, 19, 17)`; Tab ring 2 px,
  offset 3, radius 4; a press on a title leaves the address; at 844 × 390 the footer is 63 tall.

## Done when

- `pnpm uikit:typecheck`, `pnpm typecheck`, `pnpm deps`, `pnpm knip`, `pnpm check:polka-tree` green.
- `e2e/kit-next-shelf-noscript.spec.ts` passes with every KH6 number of §6; every other `kit-next-shelf-*` spec
  unedited and green.
- `pnpm uikit:build` and `pnpm uikit:typecheck` green (`uikit:qa:quick` is gone, #1073).

## Perf

- Kit only; the no-script page is a static string with no scene. No budget moves.

## Done

- 2026-12-15: SH22 at 390 × 844 and SH24 at 1440 × 900 match §2.4 within 0.5 px (SH24: columns at 28, 381, 734,
  1087, each 325, 25 rows, footer 1355.8, root `scrollHeight` 1419, the wheel scrolls the root); SH23 one row, tick
  18; SH25 on SH18's line box, no `ol`; 19 books one column 640 (footer 1139.8, page 1203), 20 `is-long` 4 × 5;
  pointer underline, Tab ring, a press keeps the address; 844 × 390 footer 63. SH28: Scotland is the kit's portrait
  (28 of 28), so its tick is 18 from 405.1, its foot at §6's 423.1 (409.1 + 14). KH5's `page.ts` / `noscript.css`
  needed no edit.
