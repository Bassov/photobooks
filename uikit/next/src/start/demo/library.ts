/* The sample library of the Start pages (spec rd-start 1, 4.2): the nine books of the Studio's shelf with
   the covers the Designer rendered (`public/start/covers/<slug>.jpg`, 2x, 320 px tall, no gloss, no
   shadow: those are CSS), the two library folders and the three loose prints of the first run.
   Photographs: see Credits (`public/start/CREDITS.md`). */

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
  book("my", "Oahu, February 2026", [28, 21], 26, [2026, 12, 3, 10], [2026, 2, 21]),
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

export interface Print {
  src: string
  /** Width ÷ height of the photograph, to three places as the Studio writes it (`ratio.toFixed(3)`). */
  ratio: number
  /** Width, left and top in % of the book; turn in degrees (Studio `01-start-empty.js` line 8). */
  w: number
  x: number
  y: number
  r: number
}

/** The three loose prints around the empty book. */
export const PRINTS: readonly Print[] = [
  { src: "./start/prints/salt-water-03.webp", ratio: 1.333, w: 17, x: -7, y: 74, r: -7 },
  { src: "./start/prints/salt-water-11.webp", ratio: 0.75, w: 10, x: 91, y: -24, r: 6 },
  { src: "./start/prints/salt-water-06.webp", ratio: 1.5, w: 15, x: 92, y: 78, r: 4 },
]
