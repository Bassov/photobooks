import { BOOK, FOCUS, type SampleBook } from "../../demo/book"
import { HERO_GRID } from "../../demo/r2"
import { MORE_LAYOUTS } from "../../demo/useLayouts"
import type { BookScenario } from "../../scenarios"

/* B10 rd-book-layouts-bar (Designer spec rd-book 5, hand-off `33` row 3). LS01: pages 7–8 in Arrange with
   `Three and one` under the pointer: lifted, named, and on the spread; the pointer takes over from there. LS02:
   pages 1–2, a full page and one photo, which only `Full page + one` suits: Shuffle is off, the bar holds it.
   R2 (rd-demo-book 4): LS01 the one edit `Hero + grid` pressed on 7–8 (`HERO_GRID`); LS02 the one edit
   `Full page + one` pressed on 1–2, holding 7–8's 06 and 05. */

const focus = BOOK.spreads[FOCUS]?.photos ?? []
const onePage = MORE_LAYOUTS.find((l) => l.id === "full-page-one")

const ONE_LAYOUT: SampleBook = {
  ...BOOK,
  spreads: BOOK.spreads.map((x, i) =>
    i === 0 && onePage
      ? { pages: x.pages, layout: onePage, photos: [focus[1] ?? null, focus[0] ?? null] }
      : x,
  ),
}

export const scenarios: readonly BookScenario[] = [
  {
    nn: 1,
    name: "Layout under the pointer",
    start: { mode: "arrange", view: "spread", spread: FOCUS, book: HERO_GRID, hovered: "three-and-one" },
  },
  { nn: 2, name: "One fitting layout", start: { mode: "arrange", view: "spread", spread: 0, book: ONE_LAYOUT } },
]
