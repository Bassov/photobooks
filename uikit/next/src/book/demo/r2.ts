import { BOOK, FOCUS, type SampleBook, samplePhoto, type Spread } from "./book"
import { layoutById } from "./layouts"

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
