import type { SampleBook, Spread } from "../../demo/book"
import type { BookStart } from "../../demo/BookDemo"
import { PAGE_OWN } from "../../demo/pageLayouts"
import { onSpread, SINGLE_BOOK, SINGLE_LAST } from "../../demo/singleBook"
import type { SheetStart } from "../../demo/useSheet"
import type { BookScenario } from "../../scenarios"

/* KS6 (Designer Spec rd-prod-w2-2 §4–§6, coverage rows 1–9; mock-ups `83`, `83b`, `83c`, `83d`, board `84`): the
   Layouts sheet opened from a single page of the single sample, in Arrange. The frame's own sheet holds it, so the
   pager turns with it open (§5). 12: the last page, the page's ten tiles three a row, `One per page` pressed. 13:
   page 1, no photo frame: no tile pressed, `Save as template` off. 14: as 12, for the pointer over a tile. 15: chip
   `2`. 16: `Contact sheet` 3 × 2 on the page. 17–19: My templates with the page's two (the menu of `Title strip`
   open; the name of `Last page` open for typing; none). 20: the page with four frames of its own (`PAGE_OWN`). */

const LAST = SINGLE_BOOK.spreads[SINGLE_LAST] as Spread

/** The single sample with the last page's four hand-drawn frames (board `84` row 3), the closing photo in the first. */
const OWN_BOOK: SampleBook = {
  ...SINGLE_BOOK,
  spreads: SINGLE_BOOK.spreads.map((s, i) =>
    i === SINGLE_LAST
      ? {
          ...s,
          layout: {
            id: "one-per-page~designed",
            name: "One per page",
            frames: PAGE_OWN.map((f) => onSpread(f, "left")),
          },
          photos: [LAST.photos[0] ?? null, null, null, null],
        }
      : s,
  ),
}

const on = (spread: number, sheet: SheetStart, book: SampleBook = SINGLE_BOOK): BookStart => ({
  mode: "arrange",
  view: "spread",
  spread,
  book,
  sheet: { open: true, ...sheet },
})

export const scenarios: readonly BookScenario[] = [
  { nn: 12, name: "All layouts, last page", start: on(SINGLE_LAST, {}) },
  { nn: 13, name: "All layouts, page 1", start: on(0, {}) },
  { nn: 14, name: "Layout under the pointer, single page", start: on(SINGLE_LAST, {}) },
  { nn: 15, name: "Chip 2, single page", start: on(SINGLE_LAST, { chip: "2" }) },
  { nn: 16, name: "Contact sheet on a single page", start: on(SINGLE_LAST, { contact: { cols: 3, rows: 2 } }) },
  { nn: 17, name: "My templates, single page", start: on(SINGLE_LAST, { tab: "mine", menu: "title-strip" }) },
  { nn: 18, name: "Template name typed", start: on(SINGLE_LAST, { tab: "mine", naming: "last-page" }) },
  { nn: 19, name: "No templates for a single page", start: on(SINGLE_LAST, { tab: "mine", templates: [] }) },
  { nn: 20, name: "Custom on a single page", start: on(SINGLE_LAST, {}, OWN_BOOK) },
]
