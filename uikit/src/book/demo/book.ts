import { SAMPLE_BOOK } from "../../frame/demo/sampleBook"
import {
  type BookSpread,
  type BookTextFrame,
  COVER_DESIGN,
  FOCUS as SAMPLE_FOCUS,
  PAGES,
  SPREADS,
} from "../../sample/book"
import { photoOf, photoSrc } from "../../sample/photos"
import type { Layout } from "./layouts"
import type { Made, PaperItem, PaperLayer } from "./paper"

/* The sample book of stage rd-book: `Thailand, summer 2026` (Designer Spec rd-demo-book 1.3, 1.4), its 55 spreads
   read from the `sample/` module in the shape the kit's components take. No engine plan: every picture spread is
   the Studio's own arrangement (a `~designed` layout, so Arrange names it `Custom, N frames`); the title spread and
   the last one hold text frames only. Sample data. */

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
  /** The paper's colour (`#ffffff` White, `#111111` Black); none: the kit's paper. */
  ground?: string
  /** The caption each frame starts with, by slot (`""`: none); Arrange's and Design's captions start from them. */
  captions?: readonly string[]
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
  /** `single`: the book starts and ends with one page, as the product prints it (page 1 a right-hand page, pairs
   *  between, the last page a left-hand one; `singleBook.ts`); absent: pairs from pages 1–2, drawn as always. */
  ends?: "single"
}

/** The book's id of the sample's picture `nn` ("05" → `thailand/05`); the tray numbers them bare. */
export const bookPhotoId = (nn: string) => `thailand/${nn}`

/** The tray's number of a book id (`thailand/05` → "05"). */
export const trayPhotoId = (id: string) => id.replace(/^thailand\//, "")

/** Picture `nn` as a frame holds it: at 160 (the kit asks the width each place needs), centred. */
export const samplePhoto = (nn: string): Photo => ({
  id: bookPhotoId(nn),
  src: photoSrc(nn, 160),
  alt: photoOf(nn).alt,
  focus: { x: 0.5, y: 0.5 },
})

const pagesOf = (i: number) => `${String(i * 2 + 1)}–${String(i * 2 + 2)}`

/** Pages 7–8: the spread every spread-level scenario shows. */
export const FOCUS = SAMPLE_FOCUS

/** A spread in mm → the kit's fraction frame. */
const frameOf = ([x, y, w, h]: readonly [number, number, number, number]) => ({ x, y, w, h })

/** The master's page numbers of spread `i` (master A has no running heads), the hidden ones left out; heads at none.
 *  Kept free of `paper.ts`'s values (it imports this module). */
function numbersOf(i: number, hidden: BookSpread["hiddenNumbers"]): PaperItem[] {
  const mx = 18 / 560
  const yB = 1 - (18 / 210) * 0.52
  return [
    { id: "number-l", kind: "number" as const, x: mx, y: yB, side: "l" as const, text: String(i * 2 + 1) },
    { id: "number-r", kind: "number" as const, x: 1 - mx, y: yB, side: "r" as const, text: String(i * 2 + 2) },
  ].filter((n) => !hidden.includes(n.side === "l" ? "left" : "right"))
}

const textLayer = (t: BookTextFrame, k: number): PaperLayer => ({
  kind: "text",
  id: `text-${String(k + 1)}`,
  box: frameOf(t.box),
  lines: t.lines,
  textStyle: t.style,
})

/** The sample's spread as the kit's: a picture spread on its own `~designed` layout, its frames level; text frames
 *  and hidden page numbers as Design's `made`. */
function spreadOf(s: BookSpread): Spread {
  const n = s.frames.length
  const layout: Layout =
    n > 0
      ? { id: `plate-${String(s.i)}~designed`, name: "As made", frames: s.frames.map((f) => frameOf(f.box)) }
      : { id: `text-${String(s.i)}`, name: "Text only", frames: [] }
  const levels: PaperLayer[] = Array.from({ length: n }, (_, slot) => ({ kind: "frame", slot }))
  const own = s.texts.length > 0 || s.hiddenNumbers.length > 0
  const captions = s.frames.map((f) => s.captions.find((c) => c.photo === f.photo)?.text ?? "")
  return {
    pages: pagesOf(s.i),
    layout,
    photos: s.frames.map((f) => samplePhoto(f.photo)),
    ...(own ? { made: { layers: [...levels, ...s.texts.map(textLayer)], items: numbersOf(s.i, s.hiddenNumbers) } } : {}),
    ground: s.ground,
    ...(captions.some((c) => c !== "") ? { captions } : {}),
  }
}

/** The book's 55 spreads. */
const SPREADS_OF: readonly Spread[] = SPREADS.map(spreadOf)

/** A sample book of `pages` pages: up to 110 the book's first `pages / 2` spreads; over 110 the 55, then the picture
 *  spreads again from pages 3–4 (the thick book of 120 pages). */
export function bookOf(pages: number): SampleBook {
  const pictures = SPREADS_OF.slice(1, -1)
  return {
    title: SAMPLE_BOOK.title,
    size: SAMPLE_BOOK.size,
    pages,
    spreads: Array.from({ length: pages / 2 }, (_, i): Spread => {
      const own = SPREADS_OF[i]
      if (own) return own
      // a repeated picture spread keeps its frames and ground; the page numbers are its own place's
      const { made: _made, ...again } = pictures[(i - SPREADS_OF.length) % pictures.length] as Spread
      return { ...again, pages: pagesOf(i) }
    }),
  }
}

export const BOOK: SampleBook = bookOf(PAGES)

/** The cover's photo (91, centred) and the book's colours: the endpapers are the book colour at 72 % on white, the
 *  back cover the cover's colour (hand-off rd-demo-book 4.8). */
export const COVER_PHOTO: Photo = samplePhoto(COVER_DESIGN.photo)
export const BOOK_COLOR: string = COVER_DESIGN.bookColor
export const COVER_COLOR: string = COVER_DESIGN.coverColor
