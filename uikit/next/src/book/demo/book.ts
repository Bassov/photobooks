import { SAMPLE_BOOK } from "../../frame/demo/sampleBook"
import { layoutById, type Layout } from "./layouts"

/* The sample book of stage rd-book (Studio kit.js `BOOK`): rd-frame's sample book (title, size, 26 pages) with
   its spreads. Pages 7–8 are the Studio's, as its engine plans them (salt-water/07, 09, 10, 11 with their focus
   points) on the frames of `Hero + grid`, the fifth frame empty. The other spreads are planned by B2 (the whole
   book); until then each is one empty frame a page. Sample data. */

export interface Photo {
  id: string
  src: string
  alt: string
  /** Where the photo is anchored in its frame, as fractions (the engine's `focus`). */
  focus: { x: number; y: number }
}

export interface Spread {
  /** "7–8". */
  pages: string
  layout: Layout
  /** The photo of each frame of the layout, in order; `null` for an empty frame. */
  photos: readonly (Photo | null)[]
}

export interface SampleBook {
  title: string
  size: string
  pages: number
  spreads: readonly Spread[]
}

/* The kit's 160 px renditions (public/tiles, credits there). salt-water/11, the tall photo, is not among them:
   12 stands in until the photographs come at full size with the tray's (R5). */
const photo = (nn: string, alt: string, x: number, y: number): Photo => ({
  id: `salt-water/${nn}`,
  src: `./tiles/salt-water-${nn}.webp`,
  alt,
  focus: { x, y },
})

const pagesOf = (i: number) => `${String(i * 2 + 1)}–${String(i * 2 + 2)}`

/** Pages 7–8: the spread every spread-level scenario shows (kit.js `FOCUS`). */
export const FOCUS = 3

const focusSpread: Spread = {
  pages: pagesOf(FOCUS),
  layout: layoutById("hero-grid"),
  photos: [
    photo("07", "Surfer inside a green barrel", 0.458, 0.579),
    photo("09", "Inside a breaking wave", 0.606, 0.553),
    photo("10", "Turquoise wave tube", 0.466, 0.573),
    photo("12", "Sunburst seen from underwater", 0.469, 0.48),
    null,
  ],
}

export const BOOK: SampleBook = {
  title: SAMPLE_BOOK.title,
  size: SAMPLE_BOOK.size,
  pages: SAMPLE_BOOK.pages,
  spreads: Array.from({ length: SAMPLE_BOOK.pages / 2 }, (_, i) =>
    i === FOCUS ? focusSpread : { pages: pagesOf(i), layout: layoutById("one-per-page"), photos: [null, null] },
  ),
}
