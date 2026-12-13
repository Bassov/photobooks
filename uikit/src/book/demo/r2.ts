import { BOOK, FOCUS, type SampleBook, samplePhoto, type Spread } from "./book"
import { layoutById } from "./layouts"
import { headItems, MADE_7_8, masterItems, relaid } from "./paper"

/* R2 states of the sample book shared by rd-book's scenarios (Designer Spec rd-demo-book 4, R2): each is the real
   book with one edit, named here; a scenario that takes one names it in its note. */

const focus = BOOK.spreads[FOCUS] as Spread

/** The one edit `Hero + grid` pressed on pages 7–8: its five frames take 05 (the hero) and 06 (the tall frame of
 *  page 8) where they stood, the two small frames are filled from the tray's 88 and 89 (Spec 4 `Design scenarios`),
 *  the fifth stays empty. The spread's captions keep their photos. */
export const HERO_GRID_SPREAD: Spread = {
  pages: focus.pages,
  layout: layoutById("hero-grid"),
  photos: [focus.photos[0] ?? null, samplePhoto("88"), samplePhoto("89"), focus.photos[1] ?? null, null],
  ...(focus.ground ? { ground: focus.ground } : {}),
  ...(focus.captions ? { captions: [focus.captions[0] ?? "", "", "", focus.captions[1] ?? "", ""] } : {}),
}

/** The sample book with spread `i` replaced. */
export const withSpread = (book: SampleBook, i: number, spread: Spread): SampleBook => ({
  ...book,
  spreads: book.spreads.map((s, k) => (k === i ? spread : s)),
})

/** The sample book with pages 7–8 under `Hero + grid` (`HERO_GRID_SPREAD`). */
export const HERO_GRID: SampleBook = withSpread(BOOK, FOCUS, HERO_GRID_SPREAD)

/** `HERO_GRID` with two more edits (rd-demo-1 P1, the paper outside Design): a running head added to master A, so
 *  every spread carries `headItems` beside its own numbers (a spread on another master draws none, `paperOf`), and
 *  a Title on page 8 (`MADE_7_8`) over the five frames, its number 8 hidden; on 7–8 the left head stands at
 *  column 3 (100 mm). */
export const TITLE_AND_HEADS: SampleBook = {
  ...HERO_GRID,
  spreads: HERO_GRID.spreads.map((s, i): Spread => {
    const n = s.layout.frames.length
    const made = i === FOCUS ? relaid(MADE_7_8, n) : (s.made ?? relaid({ layers: [] }, n))
    const items = made.items ?? masterItems(i, null)
    return { ...s, made: { ...made, items: [...headItems(i === FOCUS ? 100 / 560 : null), ...items] } }
  }),
}
