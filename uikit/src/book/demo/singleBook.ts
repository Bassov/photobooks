import type { Frame, Layout } from "../types"
import { BOOK, type SampleBook, type Spread, samplePhoto } from "./book"
import type { PaperLayer } from "./paper"
import { type PageSide, pageLayouts } from "./pageLayouts"

/* The kit's second sample: the book as the product prints it, a single first and a single last page (Designer Spec
   rd-prod-w2-1 §2, rd-prod-w2-2 §2 and §4; Studio `screens/_single.js`). Built from the pair sample `BOOK`, which
   stays as it is; it reaches a screen only through a scenario's `start.book` (page `single-pages`). 56 cells, 110
   pages: cell 0 the right-hand page of the title spread (page 1), cells 1–54 the sample's spreads one page earlier
   (2–3 … 108–109), cell 55 a closing photograph on a left-hand page (110). Each cell keeps the `Spread` shape, its
   frames in fractions of the spread: a single page is the half of its spread on its side. Sample data. */

/** The cells of the single sample. */
export const SINGLE_CELLS = BOOK.spreads.length + 1
/** The closing page's cell. */
export const SINGLE_LAST = SINGLE_CELLS - 1

/** The page count of a single book of `cells` cells (the product's `pagesOf`): a page, pairs, a page. */
export const pagesIn = (cells: number) => 2 * (cells - 1)

/** The label of cell `i` of `cells` (the product's `pageLabel`): `1`, `2–3` … `108–109`, `110`. */
export function label(i: number, cells: number = SINGLE_CELLS): string {
  if (i === 0) return "1"
  if (i === cells - 1) return String(2 * i)
  return `${String(2 * i)}–${String(2 * i + 1)}`
}

/** How cell `i` is named in a sentence, a tooltip or an accessible name: `Page 1`, `Pages 6–7`, `Page 110`. */
export const named = (i: number, cells: number = SINGLE_CELLS): string =>
  `${i === 0 || i === cells - 1 ? "Page" : "Pages"} ${label(i, cells)}`

/** The pager's words: the page or the pages, a slash, the book's page count (`1 / 110`, `2–3 / 110`). */
export const pagerWords = (i: number, cells: number = SINGLE_CELLS): string => `${label(i, cells)} / ${String(pagesIn(cells))}`

/** The side of cell `i` when it is a single page of a single book (page 1 `right`, the last `left`); none for a
 *  pair, and for every cell of a pair book. */
export function sideOf(book: Pick<SampleBook, "ends" | "spreads">, i: number): PageSide | undefined {
  if (book.ends !== "single") return undefined
  if (i === 0) return "right"
  if (i === book.spreads.length - 1) return "left"
  return undefined
}

/** A frame in fractions of the spread as fractions of its page on `side`. */
export const onPage = (f: Frame, side: PageSide): Frame => ({
  x: (f.x - (side === "right" ? 0.5 : 0)) * 2,
  y: f.y,
  w: f.w * 2,
  h: f.h,
})

/** A frame in fractions of the page on `side` as fractions of its spread. */
export const onSpread = (f: Frame, side: PageSide): Frame => ({
  x: f.x / 2 + (side === "right" ? 0.5 : 0),
  y: f.y,
  w: f.w / 2,
  h: f.h,
})

/** A layout of one page laid on its half of the spread. */
const spreadLayout = (l: Layout, side: PageSide): Layout => ({ ...l, frames: l.frames.map((f) => onSpread(f, side)) })

/** The two layouts in the bar under a single page with a photo frame (`81b`, rd-prod-w2-2 §2): `One per page` and
 *  `Full bleed`, in fractions of the spread. */
function rowOf(side: PageSide): readonly [Layout, Layout] {
  const all = pageLayouts(side)
  const take = (id: string) => {
    const found = all.find((l) => l.id === id)
    if (!found) throw new Error(`no layout ${id}`)
    return spreadLayout(found, side)
  }
  return [take("one-per-page"), take("full-bleed")]
}
const rows: Readonly<Record<PageSide, readonly [Layout, Layout]>> = { left: rowOf("left"), right: rowOf("right") }

/** The bar's layouts for a single page on `side`: none for a page with no photo frame (page 1 of the sample:
 *  no picker, Shuffle off), else `One per page` and `Full bleed` (fractions of the spread). */
export function pageRow(spread: Spread, side: PageSide): readonly Layout[] {
  return spread.layout.frames.length === 0 ? [] : rows[side]
}

/** The single book as it stands after the whole book's ops (which label in pairs): every cell labelled by the
 *  product's rule, the page count a page, pairs, a page. A pair book as it is. */
export function singleFrom(book: SampleBook): SampleBook {
  if (book.ends !== "single") return book
  const cells = book.spreads.length
  return { ...book, pages: pagesIn(cells), spreads: book.spreads.map((s, i) => ({ ...s, pages: label(i, cells) })) }
}

/** `s` with every page number one less (`3–22` → `2–21`). */
const less1 = (s: string) => s.replace(/\d+/g, (n) => String(Number(n) - 1))

/** The list of plates and the colophon one page earlier (`_single.js` `spreadOf`): the plates' page numbers one less,
 *  and the closing photograph makes eighty-eight. */
function earlier(layer: PaperLayer): PaperLayer {
  if (layer.kind !== "text") return layer
  const pages = layer.textStyle === "caption" && layer.lines.every((l) => /^\d+–\d+$/.test(l))
  return {
    ...layer,
    lines: layer.lines.map((l) => (pages ? less1(l) : l.replace("Eighty-seven", "Eighty-eight"))),
  }
}

/** The paper of the list of plates (white): the closing page's too. */
const plainGround = BOOK.spreads[BOOK.spreads.length - 1]?.ground

/** The closing page: picture 88 inside the margins of the last page (`One per page`), filled, centred. */
const CLOSING: Spread = {
  pages: label(SINGLE_LAST),
  layout: rows.left[0],
  photos: [samplePhoto("88")],
  ...(plainGround === undefined ? {} : { ground: plainGround }),
}

/** The single sample: `Thailand, summer 2026` as the product prints it. */
export const SINGLE_BOOK: SampleBook = {
  ...BOOK,
  ends: "single",
  pages: pagesIn(SINGLE_CELLS),
  spreads: [
    ...BOOK.spreads.map((s, i) => ({
      ...s,
      pages: label(i),
      ...(s.made ? { made: { ...s.made, layers: s.made.layers.map(earlier) } } : {}),
    })),
    CLOSING,
  ],
}
