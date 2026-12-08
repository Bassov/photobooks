import { SAMPLE_BOOK, SAMPLE_PHOTOS } from "../../frame/demo/sampleBook"
import { layoutById, type Layout } from "./layouts"
import { MADE_7_8, type Made } from "./paper"

/* The sample book of stage rd-book (Studio kit.js `BOOK`): rd-frame's sample book (title, size, 26 pages) with
   its spreads. Pages 7–8 are the Studio's, as its engine plans them (salt-water/07, 09, 10, 11 with their focus
   points) on the frames of `Hero + grid`, the fifth frame empty. The other spreads are the engine's plan (B2, the
   whole book). Sample data. */

export interface Photo {
  id: string
  src: string
  alt: string
  /** Where the photo is anchored in its frame, as fractions (the engine's `focus`). */
  focus: { x: number; y: number }
  /** The file is no longer in the book's folder (hand-off 4.8): its frame keeps its place with the triangle. */
  missing?: boolean
}

export interface Spread {
  /** "7–8". */
  pages: string
  layout: Layout
  /** The photo of each frame of the layout, in order; `null` for an empty frame. */
  photos: readonly (Photo | null)[]
  /** What Design made on it (`paper.ts`): its layers and the master's items as it changed them; none: the layout's
   *  frames, level, and the master's own items. */
  made?: Made
}

export interface SampleBook {
  title: string
  size: string
  pages: number
  spreads: readonly Spread[]
  /** Each spread's master by index (rd-masters' state: a letter, or null for none); rd-masters' sample
   *  (`MASTER_OF`) when left out, and for a spread past its end. */
  masters?: readonly (string | null)[]
  /** The book's masters as edited (rd-masters' `Master`: its letter and whether it shows its page numbers); a master
   *  not named shows them. */
  masterList?: readonly { letter: string; numbers?: boolean }[]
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
  // as accepted `02` and `03` draw it: the Title over the frames, the left head moved, no `8`
  made: MADE_7_8,
}

/** A frame as the engine planned it: the photo's number in the series, the frame (fractions of the spread), the
 *  photo's focus point. */
type Planned = readonly [nn: string, x: number, y: number, w: number, h: number, fx: number, fy: number]

/* The Studio's engine plan of the sample folder (kit.js `PLAN`: `planBook` of the 34 photos, seed and cover of
   `HERO_BOOK`), printed once and copied: the frames of each spread as the engine lays them out (its own layouts,
   not the Layouts sheet's ten), to 4 places. Pages 7–8 (index 3) are `focusSpread` above. */
const PLAN: readonly (readonly Planned[])[] = [
  [["01", 0, 0, 0.5, 1, 0.518, 0.7], ["02", 0.5375, 0.1177, 0.43, 0.7646, 0.535, 0.663]],
  [["03", 0.0408, 0.0867, 0.4133, 0.8267, 0.493, 0.421], ["04", 0.5375, 0.1177, 0.43, 0.7646, 0.424, 0.567]],
  [["05", 0, 0, 0.5, 1, 0.366, 0.549], ["06", 0.5975, 0.2037, 0.31, 0.5512, 0.646, 0.475]],
  [],
  [
    ["12", 0, 0, 0.5, 1, 0.488, 0.373],
    ["13", 0.6187, 0.0912, 0.2675, 0.5351, 0.577, 0.554],
    ["14", 0.6187, 0.6503, 0.1293, 0.2586, 0.626, 0.518],
    ["15", 0.757, 0.6503, 0.1293, 0.2586, 0.488, 0.563],
  ],
  [["16", 0.0925, 0.1693, 0.31, 0.62, 0.395, 0.545], ["17", 0.5432, 0.0867, 0.4187, 0.8267, 0.49, 0.391]],
  [["18", 0, 0, 0.5, 1, 0.498, 0.375], ["19", 0.5375, 0.3817, 0.2666, 0.4741, 0.392, 0.697]],
  [["20", 0.0325, 0.1776, 0.3059, 0.6117, 0.43, 0.636], ["21", 0.6235, 0.1776, 0.344, 0.6117, 0.54, 0.7]],
  [
    ["23", 0.1346, 0.0867, 0.2257, 0.4013, 0.415, 0.689],
    ["24", 0.1346, 0.512, 0.2257, 0.4013, 0.481, 0.416],
    ["25", 0.6396, 0.0867, 0.2257, 0.4013, 0.497, 0.474],
    ["26", 0.6396, 0.512, 0.2257, 0.4013, 0.506, 0.566],
  ],
  [
    ["28", 0.0325, 0.1177, 0.43, 0.7646, 0.527, 0.7],
    ["30", 0.602, 0.0907, 0.3009, 0.5351, 0.462, 0.3],
    ["31", 0.602, 0.6498, 0.146, 0.2596, 0.552, 0.386],
    ["32", 0.757, 0.6498, 0.146, 0.2596, 0.427, 0.522],
  ],
  [["33", 0.1959, 0.3817, 0.2666, 0.4741, 0.451, 0.435], ["34", 0.5, 0, 0.5, 1, 0.49, 0.508]],
  [["35", 0, 0, 0.25, 1, 0.489, 0.491], ["36", 0.5975, 0.2037, 0.31, 0.5512, 0.614, 0.433]],
  [["37", 0.0325, 0.1177, 0.43, 0.7646, 0.421, 0.369], ["39", 0.5, 0, 0.5, 1, 0.611, 0.481]],
]

const altOf = (nn: string) => SAMPLE_PHOTOS.find((p) => p.id === nn)?.alt ?? ""

/** The spread at `i` with the frames and photos the engine planned for `plan`'s spread `from`. */
function planned(i: number, from: number): Spread {
  if (from === FOCUS) return { ...focusSpread, pages: pagesOf(i) }
  const frames = PLAN[from] ?? []
  return {
    pages: pagesOf(i),
    layout: { id: `planned-${String(from)}`, name: "As planned", frames: frames.map(([, x, y, w, h]) => ({ x, y, w, h })) },
    photos: frames.map(([nn, , , , , fx, fy]) => photo(nn, altOf(nn), fx, fy)),
  }
}

/** A sample book of `pages` pages: the planned spreads in order, again from the start past the 26th page (the
 *  Designer's mock-up of a 78-page book repeats them, so only pages 7–8 have an empty frame). */
export function bookOf(pages: number): SampleBook {
  return {
    title: SAMPLE_BOOK.title,
    size: SAMPLE_BOOK.size,
    pages,
    spreads: Array.from({ length: pages / 2 }, (_, i) => {
      const from = i % PLAN.length
      return planned(i, i >= PLAN.length && from === FOCUS ? FOCUS + 1 : from)
    }),
  }
}

export const BOOK: SampleBook = bookOf(SAMPLE_BOOK.pages)

/** The cover's photo (the engine's `cover.photoId`) and the book's colour (`HERO_BOOK.color`, the cover's
 *  `color`): the endpapers are the colour at 72 % on white, the back cover the cover's colour. */
export const COVER_PHOTO: Photo = photo("07", "Surfer inside a green barrel", 0.458, 0.579)
export const BOOK_COLOR = "#528478"
export const COVER_COLOR = "#4a776c"
