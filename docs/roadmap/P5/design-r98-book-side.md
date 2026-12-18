# design-r98-book-side

Tag: lite
Milestone: P5
Title: Bug: /next-roadmap-item design-r98-book-side
Status: done

Round 98 (Designer parity rd-prod-w6 p1 NOT PASS, FS01 At rest): the Finish sheet draws every book 4 : 3. Fix in kit + prod, M292 (Designer decision, verbatim in the kit): the book's side box takes the book's proportion at height 225 (width = 225 × w / h); past 300 wide it is 300 × (300 × h / w); centred where it stands; crop marks on the box. A5 portrait 14.8 × 21 → 158.57 × 225; the kit's 28 × 21 sample stays 300 × 225.

## Scope

- [x] Kit: `uikit/src/finish/BookSide/**` takes a `trim` prop and sizes the box by the M292 rule (`bookBox.ts`, unit-tested: portrait, square, wide past 300); the finish demo passes the sample trim (or the trim its size fact names); a `finish-sheet` story `A5 portrait`.
- [x] Prod: `src/polka/finish/bookSide.ts` carries the book's trim; `FinishHost.tsx` passes it to BookSide. Every caller of BookSide passes a trim.
- [x] e2e: `e2e/kit-next-finish-book-cover.spec.ts` pins the A5 story's box; new `e2e/polka-finish-book-side.spec.ts` pins the prod A5 box, centre, facts and the crop marks' paint.
- **Browser check:** kit `#/full/finish-sheet?scenario=A5 portrait` and prod `?ui=polka&testLibrary` with an A5 book at 1440 × 900.
- **Lane boundaries:** design-r98-finish-site-check owns `src/polka/finish/{useSiteFolder,siteModel,SiteCard,useCheck}`, `src/core/print/finishCheck.ts`; no other `uikit/**` files.

## Done when

- Kit at 1440 × 900: sample 28 × 21 box 300 × 225; a 14.8 × 21 story 158.57 × 225 (±0.5).
- Prod with an A5 portrait book: box 158.57 × 225, centred at the kit's centre, crop marks on the box corners (paint probe), `14.8 × 21 cm` under it.
- Unit test for the size rule (portrait, square, wide past 300). typecheck, deps, knip, lint, stryker ≥85 on touched files, `pnpm test:e2e:changed:quiet` green. PR body lists M292.
