import type { SampleBook } from "../../demo/book"
import { pageLayouts } from "../../demo/pageLayouts"
import { onSpread, SINGLE_BOOK, SINGLE_LAST } from "../../demo/singleBook"
import type { BookScenario } from "../../scenarios"

/* KS3 (Designer Spec rd-prod-w2-1 §3.1, row 3 of the coverage table; hand-off 4.3, board `82` rows 1 and 2): a single
   page's label row, half as wide as a spread's. 3: page 1 with a specimen of three frames, one photo's file missing,
   one frame empty: `1`, ▲ `1 missing`, `1 empty` at rest (129 of 131). 4: the same under the pointer: the count
   steps out, the warning folds to its triangle, `Shuffle` to its sign (89). 5: a window of 1280 (cells 234, rows
   115): page 110 under the pointer, `Shuffle` as its sign (77). */

/** `Hero + two` on page 1, in fractions of the spread. */
const heroTwo = (() => {
  const l = pageLayouts("right").find((x) => x.id === "hero-two")
  if (!l) throw new Error("no layout hero-two")
  return { ...l, frames: l.frames.map((f) => onSpread(f, "right")) }
})()

const [first, second] = SINGLE_BOOK.spreads[1]?.photos.filter((p) => p !== null) ?? []
if (!first || !second) throw new Error("no photos on pages 2–3")

/** The single sample with page 1's specimen: a photo, a photo whose file is missing, an empty frame. */
const NOTED: SampleBook = {
  ...SINGLE_BOOK,
  spreads: SINGLE_BOOK.spreads.map((s, i) =>
    i === 0 ? { ...s, layout: heroTwo, photos: [first, { ...second, missing: true }, null] } : s,
  ),
}

export const scenarios: readonly BookScenario[] = [
  { nn: 3, name: "Single page, notes", start: { mode: "arrange", view: "book", spread: 0, book: NOTED } },
  {
    nn: 4,
    name: "Single page, notes under the pointer",
    start: { mode: "arrange", view: "book", spread: 0, book: NOTED, under: 0 },
  },
  {
    nn: 5,
    name: "Single page, narrow cell",
    start: {
      mode: "arrange",
      view: "book",
      spread: SINGLE_LAST,
      book: SINGLE_BOOK,
      under: SINGLE_LAST,
      window: { width: 1280, height: 800 },
    },
  },
]
