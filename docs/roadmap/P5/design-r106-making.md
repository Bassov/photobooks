# design-r106-making

Tag: feature
Milestone: P5
Title: Bug: /next-roadmap-item design-r106-making
Status: done

Designer parity rd-prod-w2 p2 NOT PASS (M312, M313, M316): the sample's making has no `Skip`, Esc or a press leaves
the book unfilled, the bar and the tray are not in their making state; the kit's closing toast stands over the tray.

## Scope

- [ ] M312: while a book is made (the sample trip and a folder) the bar shows `Skip` (kit 59 × 34 at 1071, 11 at
      1440 × 900). `Skip`, Esc or a press anywhere gives the finished book: the sample's photos are in the book from
      the start, so it is placed at once (≥ 80 of 91, > 4 pages, the closing toast) within 1 s; a folder's show ends
      and its photos are placed when its reading ends, as before. Callers of the making path:
      `src/polka/start/useMakeBook.ts` → `makeBookFromFolder`, the test seam `makeBookFromFiles`
      (`src/editor/projectSession.ts`), `src/polka/sample/openSampleBook.ts` (Start's `Try the sample trip`,
      `sampleTestApi.ts`).
- [ ] M313: while the show plays the bar is in its making state: `Arrange`, `Design`, `Preview` off
      (rgb(142, 146, 139), opacity 0.6), no saving word, no page count until the flight (the plan); the tray reads
      `Reading photos <file> <n> of <N>` in its `pk-prog` row (272 × 26 at 16, 851.44) through the read and the sort;
      the sample's photos land on the sheet one by one as they are read, not all 91 at once.
- [ ] M316 (kit): `book-making`'s closing toast stands on the frame's region, 26 px above the tray (y 740 at
      1440 × 900, rd-frame M188), as the product's; prod unchanged.
- **UI kit:** `uikit/src/book/demo/MakingDemo.tsx` (the bar's making state, `Skip`, the tray's run), `uikit/src/frame/TopBar/TopBarView.tsx` (`making`, `onSkip`), `uikit/src/frame/Tray/Tray.tsx` (`run`); UI ref: `uikit#/full/book-making`.
- **Browser check:** `?ui=polka`, `Try the sample trip`: `Skip` in the bar, Arrange / Design / Preview off, no
  page count, `Reading photos … n of 91` in the tray, the sheet fills one by one; Esc 1.5 s in: the whole book with
  its photos, `N pages`, `N of 91 placed`, the toast. Kit `#/full/book-making?scenario=Reading`: `Skip`, the toast at
  y 740. e2e `polka-sample-making.spec.ts`, `kit-next-book-making.spec.ts`.
- **Perf:** no new interaction; the bar and tray read two existing stores with `useSyncExternalStore`.

## Done when

M312, M313, M316 as above in e2e at 1440 × 900 (boxes ±1 px). typecheck, deps, knip, lint, stryker ≥ 85 on touched
files, `pnpm test:e2e:changed:quiet` green. Lane files untouched (`design/**`, `cover/**`, `layouts/**`,
`spread/*Host.tsx`, `spread/arrange.ts`, `tray/useRemove.ts`, `uikit/src/start/**`, `SpreadOnTable/**`).
