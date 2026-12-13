import { BOOK, FOCUS, type SampleBook } from "../../demo/book"
import { MADE_7_8, relaid } from "../../demo/paper"
import { HERO_GRID_SPREAD, withSpread } from "../../demo/r2"
import { sheetDemo } from "../../demo/SheetDemo"
import type { BookScenario } from "../../scenarios"

/* B11 rd-book-layouts-sheet (Designer spec rd-book 5, hand-off 4.6, `04`). Pages 7–8 in Arrange with the Layouts
   sheet open beside the spread. LS03: all ten layouts, `Hero + grid` (the spread's own) pressed. LS04: chip `2`:
   only the layouts for two photos, the tabs' counts as they were. LS05: `Contact sheet` 3 × 2 applied: the spread
   is a grid of six equal frames inside the margins, the four photos in order, two frames empty, no tile pressed.
   R2 (rd-demo-book 4): pages 7–8 under `Hero + grid` (`HERO_GRID_SPREAD`: four photos, one empty frame) with the
   Title on page 8 (`MADE_7_8`, so `Contact sheet` starts its rows under it), on the kit's paper: the sheet's
   `Background` is the pages' ground, which the spread's own White would hide. */
const { ground: _white, ...onKitPaper } = HERO_GRID_SPREAD
const SHEET_BOOK: SampleBook = withSpread(BOOK, FOCUS, {
  ...onKitPaper,
  made: relaid(MADE_7_8, HERO_GRID_SPREAD.layout.frames.length),
})

const AT = { mode: "arrange", view: "spread", spread: FOCUS, book: SHEET_BOOK } as const

export const scenarios: readonly BookScenario[] = [
  { nn: 3, name: "All layouts", start: AT, demo: sheetDemo({}) },
  { nn: 4, name: "Chip 2", start: AT, demo: sheetDemo({ chip: "2" }) },
  { nn: 5, name: "Contact sheet 3 × 2 applied", start: AT, demo: sheetDemo({ contact: { cols: 3, rows: 2 } }) },
]
