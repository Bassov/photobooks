/* The sample library of the Start pages (spec rd-start 1, 4.2): the nine books of the Studio's shelf with
   the covers the Designer rendered (`public/start/covers/<slug>.jpg`, 2x, 320 px tall, no gloss, no
   shadow: those are CSS), the two library folders and the three loose prints of the first run.
   Photographs: see Credits (`public/start/CREDITS.md`). */

import { toneOf } from "../../cover/photoTone"
import { COVER_DESIGN, PAGES, TITLE } from "../../sample/book"
import { photoOf, photoSrc } from "../../sample/photos"
import type { LoosePrint } from "../EmptyBook/EmptyBook"

export interface SampleBook {
  slug: string
  title: string
  /** Page proportions in cm, width × height. */
  page: { w: number; h: number }
  /** The cover's width at 160 px tall (spec 3 BookTile: 213, 160, 120). */
  coverW: number
  pages: number
  /** The cover picture, relative to the kit's index.html. */
  cover: string
  /** When it was last edited and when it was made (local time, ms). */
  edited: number
  created: number
}

/** A local date as ms: [year, month 1–12, day, hour]. */
type Day = readonly [number, number, number, number?]
const at = ([y, m, d, hr = 12]: Day) => new Date(y, m - 1, d, hr).getTime()

/** The sample's clock: "now" for the lines under the titles (spec 4.2), fixed so every scenario reads
 *  as the Studio's 01-start (`2 days ago`, `3 weeks ago`, `in May`, …, `in 2024`). */
export const SAMPLE_NOW = at([2026, 12, 5])

const book = (
  slug: string,
  title: string,
  [w, h]: readonly [number, number],
  pages: number,
  edited: Day,
  created: Day,
): SampleBook => ({
  slug,
  title,
  page: { w, h },
  coverW: Math.round((160 * w) / h),
  pages,
  cover: `./start/covers/${slug}.jpg`,
  edited: at(edited),
  created: at(created),
})

/** The nine books, in the order of `Last edited` (Studio `_start.js` LIST, `covers/sample.json`). The
 *  dates give the Studio's lines under the titles; `created` gives the order of `Created`. */
export const BOOKS: readonly SampleBook[] = [
  // the sample book: made 5 September 2026, last opened today (Designer Spec rd-demo-book 4)
  // its cover is the sample's cover photograph (`Photo all over`) from the sample host, not a file of `covers/`
  { ...book("my", TITLE, [28, 21], PAGES, [2026, 12, 5], [2026, 9, 5]), cover: photoSrc(COVER_DESIGN.photo, 640) },
  book("tokyo-in-the-rain", "Japan, in the rain", [21, 28], 16, [2026, 11, 12], [2026, 10, 28]),
  book("ruby-the-spaniel", "Ruby", [21, 21], 14, [2026, 5, 18], [2026, 4, 30]),
  book("red-rock-road", "Utah, by Beetle", [28, 21], 12, [2026, 3, 22], [2026, 3, 1]),
  book("tyrol-in-march", "Tyrol, March", [21, 28], 14, [2026, 3, 9], [2026, 3, 4]),
  book("iceland-by-defender", "Iceland, ring road", [28, 21], 14, [2025, 10, 20], [2025, 8, 30]),
  book("the-garden-year", "The garden year", [21, 28], 12, [2025, 8, 11], [2025, 1, 6]),
  book("october-by-the-lake", "October", [21, 21], 14, [2025, 4, 27], [2025, 4, 12]),
  book("dublin-black-and-white", "Dublin, on foot", [28, 21], 16, [2024, 11, 3], [2024, 10, 19]),
]

export interface LibraryFolder {
  /** The folder's own name: `Polka`. */
  name: string
  /** The folder it is in: `Pictures`. */
  parent: string
  /** Slugs of the books kept in it. */
  books: readonly string[]
}

/** The library the sample starts with, and the one `Change` and `Use another folder…` go to (spec 4.1, 4.2). */
export const POLKA: LibraryFolder = { name: "Polka", parent: "Pictures", books: BOOKS.map((b) => b.slug) }
export const ALBUMS: LibraryFolder = {
  name: "Albums",
  parent: "Pictures",
  books: ["ruby-the-spaniel", "october-by-the-lake", "the-garden-year"],
}

/** The path line of a folder (spec 4.1): `<parent> / <name>`. */
export const folderPath = (f: LibraryFolder) => `${f.parent} / ${f.name}`

/** A print of the sample's picture `id` at 640, at its own ratio (to three places as the Studio writes it,
 *  `ratio.toFixed(3)`), in its tone until the picture arrives (Designer Spec rd-demo-book-1 3); width, left and top
 *  in % of the book, turn in degrees (Studio `01-start-empty.js` line 8). */
const print = (id: string, w: number, x: number, y: number, r: number): LoosePrint => {
  const p = photoOf(id)
  const src = photoSrc(id, 640)
  return { src, tone: toneOf(src), ratio: Math.round((p.w / p.h) * 1000) / 1000, w, x, y, r }
}

/** The three loose prints around the empty book: 03 (4 : 3), 11 (2 : 3) and 08 (4 : 3), nobody in them (Designer
 *  Spec rd-demo-book 4), in the places of the old 03, 11 and 06. */
export const PRINTS: readonly LoosePrint[] = [print("03", 17, -7, 74, -7), print("11", 10, 91, -24, 6), print("08", 15, 92, 78, 4)]
