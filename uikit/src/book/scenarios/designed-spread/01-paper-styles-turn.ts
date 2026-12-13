import { SPREADS } from "../../../sample/book"
import { FOCUS, type SampleBook } from "../../demo/book"
import { BODY_BOX, LOOKS, MADE_7_8, type Made, TURN } from "../../demo/paper"
import { HERO_GRID } from "../../demo/r2"
import type { BookScenario } from "../../scenarios"

/* P2 rd-paper-styles-turn (Designer spec rd-demo-1 5; hand-off rd-demo-1 3, 6; accepted `02m`, `03g`, `62` rows 1
   and 3): pages 7–8 after a visit to Design, drawn where Design is not. DS01 the whole book (`02m`), DS02 the spread
   in Arrange at rest (`03g`), DS04 the four styles on one spread (`62` row 1), DS09 what is Design's own stays there
   (`62` row 3: an empty text frame on page 8 is not drawn; the empty photo frame keeps its ground and words). P3
   adds DS03, DS05–DS08, DS10. R2 (Designer Spec rd-demo-book 4: more than two frames, text on a picture spread,
   styled and turned frames): the sample book with `Hero + grid` pressed on 7–8 (`HERO_GRID`: hero 05, s1 88, s2 89,
   tall 06, the empty frame), then the visit to Design below; Body holds the Studio's notes of 7–8 and 9–10. */

/** Body's words: the spread's note and the next one's, so it runs past five lines at W 1384. */
const BODY_WORDS = [SPREADS[FOCUS]?.note, SPREADS[FOCUS + 1]?.note].join(" ")

/** Pages 7–8 after a visit to Design on `Hero + grid` (`_paper.js` `made`; accepted `02m`, `03g`): the hero in
 *  Hairline, s2 in Soft corners, s1 in the book's own `Wide mat, thin line` turned 4° and on top of the frames, the
 *  Title on page 8 and a Body frame in page 7's free columns. Bottom to top: hero, s2, tall, the empty frame, s1,
 *  Title, Body; the items as `MADE_7_8`'s. */
export const MADE_HERO_GRID: Made = {
  layers: [
    { kind: "frame", slot: 0, look: LOOKS.hairline, styleKey: "hairline" },
    { kind: "frame", slot: 2, look: LOOKS["soft-corners"], styleKey: "soft-corners" },
    { kind: "frame", slot: 3 },
    { kind: "frame", slot: 4 },
    { kind: "frame", slot: 1, look: LOOKS["own-1"], styleKey: "own-1", angle: TURN },
    ...MADE_7_8.layers.filter((l) => l.kind === "text"),
    { kind: "text", id: "body", box: BODY_BOX, lines: [BODY_WORDS], textStyle: "body" },
  ],
  items: MADE_7_8.items,
}

/** `HERO_GRID` with pages 7–8 made as `made`. */
export const madeBook = (made: Made): SampleBook => ({
  ...HERO_GRID,
  spreads: HERO_GRID.spreads.map((s, i) => (i === FOCUS ? { ...s, made } : s)),
})

/** `MADE_HERO_GRID`'s book: Hairline, Soft corners, the own style turned 4°, the Title and Body. */
export const MADE_BOOK = madeBook(MADE_HERO_GRID)

const texts = MADE_HERO_GRID.layers.filter((l) => l.kind === "text")

/** DS04: hero White mat, s1 Hairline, s2 Soft corners, tall the book's own style; no turn, in the layout's order. */
export const FOUR_STYLES = madeBook({
  ...MADE_HERO_GRID,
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

/** DS09: `MADE_HERO_GRID` with an empty text frame on page 8 (Design's guides and lock are in Design's state only). */
const DESIGNS_OWN = madeBook({
  ...MADE_HERO_GRID,
  layers: [...MADE_HERO_GRID.layers, { kind: "text", id: "empty", box: EMPTY_TEXT, lines: [], textStyle: "body" }],
})

export const scenarios: readonly BookScenario[] = [
  { nn: 1, name: "Whole book", start: { mode: "arrange", view: "book", spread: FOCUS, book: MADE_BOOK } },
  { nn: 2, name: "Spread", start: { mode: "arrange", view: "spread", spread: FOCUS, book: MADE_BOOK } },
  { nn: 4, name: "The four styles", start: { mode: "arrange", view: "spread", spread: FOCUS, book: FOUR_STYLES } },
  { nn: 9, name: "Design's own things", start: { mode: "arrange", view: "spread", spread: FOCUS, book: DESIGNS_OWN } },
]
