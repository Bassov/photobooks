import { BOOK, FOCUS, type SampleBook } from "../../demo/book"
import { LOOKS, MADE_SAMPLE, type Made } from "../../demo/paper"
import type { BookScenario } from "../../scenarios"

/* P2 rd-paper-styles-turn (Designer spec rd-demo-1 5; hand-off rd-demo-1 3, 6; accepted `02m`, `03g`, `62` rows 1
   and 3): pages 7–8 after a visit to Design, drawn where Design is not. DS01 the whole book (`02m`), DS02 the spread
   in Arrange at rest (`03g`), DS04 the four styles on one spread (`62` row 1), DS09 what is Design's own stays there
   (`62` row 3: an empty text frame on page 8 is not drawn; the empty photo frame keeps its ground and words). P3
   adds DS03, DS05–DS08, DS10. */

/** The sample book with pages 7–8 made as `made`. */
export const madeBook = (made: Made): SampleBook => ({
  ...BOOK,
  spreads: BOOK.spreads.map((s, i) => (i === FOCUS ? { ...s, made } : s)),
})

/** `MADE_SAMPLE`'s book: Hairline, Soft corners, the own style turned 4°, the Title and Body. */
export const MADE_BOOK = madeBook(MADE_SAMPLE)

const texts = MADE_SAMPLE.layers.filter((l) => l.kind === "text")

/** DS04: hero White mat, s1 Hairline, s2 Soft corners, tall the book's own style; no turn, in the layout's order. */
export const FOUR_STYLES = madeBook({
  ...MADE_SAMPLE,
  layers: [
    { kind: "frame", slot: 0, look: LOOKS["white-mat"], styleKey: "white-mat" },
    { kind: "frame", slot: 1, look: LOOKS.hairline, styleKey: "hairline" },
    { kind: "frame", slot: 2, look: LOOKS["soft-corners"], styleKey: "soft-corners" },
    { kind: "frame", slot: 3, look: LOOKS["own-1"], styleKey: "own-1" },
    { kind: "frame", slot: 4 },
    ...texts,
  ],
})

/** Page 8's free columns under the Title: where DS09's empty text frame stands (fractions of the spread). */
const EMPTY_TEXT = { x: 301 / 560, y: 62 / 210, w: 118 / 560, h: 30 / 210 }

/** DS09: `MADE_SAMPLE` with an empty text frame on page 8 (Design's guides and lock are in Design's state only). */
const DESIGNS_OWN = madeBook({
  ...MADE_SAMPLE,
  layers: [...MADE_SAMPLE.layers, { kind: "text", id: "empty", box: EMPTY_TEXT, lines: [], textStyle: "body" }],
})

export const scenarios: readonly BookScenario[] = [
  { nn: 1, name: "Whole book", start: { mode: "arrange", view: "book", spread: FOCUS, book: MADE_BOOK } },
  { nn: 2, name: "Spread", start: { mode: "arrange", view: "spread", spread: FOCUS, book: MADE_BOOK } },
  { nn: 4, name: "The four styles", start: { mode: "arrange", view: "spread", spread: FOCUS, book: FOUR_STYLES } },
  { nn: 9, name: "Design's own things", start: { mode: "arrange", view: "spread", spread: FOCUS, book: DESIGNS_OWN } },
]
