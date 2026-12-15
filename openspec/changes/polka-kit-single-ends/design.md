## Decisions

1. `bookOps.ts` knows the ends from its own state (`cellsOf` marks `single`), so `BookDemo` stays untouched. Labels
   and sentences use `singleBook.label`; `moveBy` / `moveTo` refuse a single page and the gaps beyond the ends.
2. Add, duplicate and delete at the ends as Designer Spec §4 (pair ↔ page relayout, delete toast, Undo of both),
   pure functions in `bookOps.ts`.
3. Photos joined on an end (`useBookOps.change` in `bookOps.ts`): frames off the page are laid out on the page
   (`pageLayouts`, `pageContactSheet`); the toast says "page" (`pageWords` in `dropPlaces.ts`).
4. `gapAt` (`dropPlaces.ts`) drops the gaps beside a `[data-side]` cell at the ends: no line for spreads or photos.
5. `useBookKeys.ts` / `Plan.tsx`: Alt at the four places and a press-move on a single row say the two sentences
   (Spec §3.6 timings) and dispatch nothing.
6. UI: the kit's `StatusLine`, `InsertLine` (`--yellow`), toast with `Undo`; no new tokens or CSS; `ui-review` before
   push.

## Touch-set & Test Plan

- Files: `uikit/src/book/demo/bookOps.ts`, `uikit/src/book/demo/dropPlaces.ts`, `uikit/src/book/Flatplan/useBookKeys.ts`,
  `uikit/src/book/Flatplan/Plan.tsx`, new `uikit/src/book/scenarios/single-pages/08-ends.ts`, new
  `e2e/kit-single-ends.spec.ts`.
- Tests: `uikit/src/book/demo/bookOps.test.ts`, new `uikit/src/book/demo/dropPlaces.test.ts`,
  `uikit/src/book/Flatplan/Plan.test.ts`; e2e S9–S13 (empty: no line at the ends, the menu; happy: line, toast;
  interact: press-move, Alt, drops) by rects, `elementsFromPoint` and pixels.
