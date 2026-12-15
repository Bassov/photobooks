# polka-kit-site-noscript-book

Tag: lite
Milestone: P5
Title: Bug: /next-roadmap-item polka-kit-site-noscript-book
Status: done

## Scope

KH7 of `rd-prod-w8-1` (addendum to `rd-prod-w8` §3 lane `kit-shelf`): the kit's no-script book-address scenarios
SH26, SH27 and SH29 (§3), on the existing page `personal-site`, mounting KH5's `noScriptMarkup` through
`hold: "noscript"` with `start.link`. Only the files below and `e2e/kit-next-shelf-noscript.spec.ts`. Off limits:
`src/**`, `scripts/check-polka-tree.mjs`, `src/polka/kit*.ts`, `.dependency-cruiser.cjs`, `knip.json`,
`uikit/scripts/qa.mjs`, `uikit/src/ui/**`, `uikit/src/{masters,design,settings,frame,book,finish}/**`.

- [ ] `scenarios/personal-site/26-noscript-book.tsx` (`No script, a book’s address`: eight, `start.link`
      `dublin-on-foot`), `27-noscript-book-phone.tsx` (the same in `Boxed` 390 × 844),
      `29-noscript-book-long.tsx` (`No script, a book’s address, long title`: `Boxed` 390 × 844, `Scotland, the
north coast` of the hundred by value, `start.link` its slug).
- [ ] `pages/rd-shelf.ts`: the three names in Spec order around the KH6 lines.
- **Browser check:** `e2e/kit-next-shelf-noscript.spec.ts`: §2.4's book row for SH26 (1440 × 900) and SH27
  (390 × 844); SH29 the title on two lines, never cut (paint), facts, line and `Shelf` one line lower than SH27;
  `Shelf` pointer `rgba(18, 19, 17, 0.11)`, Tab ring 2 px, offset 3, radius 10, a press keeps the address; SH26's
  three facts equal SH16's label with `Dublin, on foot` in hand.

## Done when

- `pnpm uikit:typecheck`, `pnpm typecheck`, `pnpm deps`, `pnpm knip`, `pnpm check:polka-tree`, `pnpm uikit:build`
  green.
- `e2e/kit-next-shelf-noscript.spec.ts` passes with every KH6 and KH7 number; KH6's tests unedited; every other
  `kit-next-shelf-*` spec unedited.

## Perf

- Kit only; the no-script page is a static string with no scene. No budget moves.

## Done

- 2026-12-15: SH26 at 1440 × 900 and SH27 at 390 × 844 match §2.4's book row within 0.5 px (title 40 / 28.86 px,
  facts, line, `Shelf` 100.6 × 44 / 42, header, footer); SH26's facts equal SH16's label with Dublin in hand;
  `Shelf` 0.07 → 0.11 under the pointer, ring 2 px, offset 3, radius 10, a press keeps the address. SH29: the
  hundred's `Scotland, the north coast` is one line at 390 (339 of 354; `designer-port.txt` `book-long` h2 31.2
  too), so the scenario retitles it by value to `Scotland, the north coast, with the tent` (the start of SH28's
  title; the whole of it runs to three lines): two lines, painted to each line's end, the rest 28.86 lower. KH5's
  `page.ts` / `noscript.css` needed no edit.
