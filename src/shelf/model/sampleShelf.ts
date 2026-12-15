import type { CoverDesign } from '../../core/coverDesign'
import type { BookObjectFmt } from '../../render/bookObjectLayout'
import { sampleSiteInput } from '../../site/sampleSite'
import type {
  SiteCatalogBook,
  SiteMeta,
  SitePageInput,
} from '../../site/siteInput'
import type { ShelfEntry } from './coverOf'

/**
 * The sample shelf `shelf.html?books=<n>` stands (rd-prod-w8 §5 P46c): books with the page sizes, page counts,
 * years, titles and cover designs of the kit's sample sets (`uikit/src/shelf/demo/books.ts` `sets.first(n)`: the
 * eight up to 8, else the hundred), so the shelf's boxes can be compared with the kit's pages. The kit's sets are
 * not behind the door, so the table is kept here; the owner is the kit's `OWNER`.
 */
const SITE: SiteMeta = {
  title: 'Nora Vale',
  author: 'Nora Vale',
  intro: 'Trips, a dog and the odd city, printed so they get looked at.',
}

type Fmt = 'L' | 'S' | 'P'
type Letter = 'A' | 'B' | 'C' | 'D'
type Row = readonly [
  title: string,
  year: number,
  fmt: Fmt,
  pages: number,
  design: Letter,
]

/** Page size in mm by the kit's format (`engine.ts` `FORMATS`, cm × 10). */
const TRIM: Record<Fmt, { w: number; h: number }> = {
  L: { w: 280, h: 210 },
  S: { w: 210, h: 210 },
  P: { w: 210, h: 280 },
}

/** The kit's design letters as the core's names (`coverOf.ts` maps them back). */
const DESIGN: Record<Letter, CoverDesign> = {
  A: 'photo',
  B: 'cloth-photo',
  C: 'type',
  D: 'band',
}

const FMT: Record<Fmt, BookObjectFmt> = {
  L: 'landscape',
  S: 'square',
  P: 'portrait',
}

/** `sets.first(100)`: the hundred, newest first; the eight stand at `EIGHT_AT`. */
// prettier-ignore
const HUNDRED: readonly Row[] = [
  ['Ruby', 2026, 'S', 14, 'B'], ['Krabi, February', 2026, 'L', 32, 'B'], ['Tom at forty', 2026, 'P', 32, 'C'],
  ['The allotment, spring', 2026, 'L', 24, 'A'], ['The garden year', 2025, 'P', 12, 'B'],
  ['Lisbon, four days', 2025, 'P', 36, 'D'], ['Lofoten in June', 2025, 'L', 32, 'B'], ['Ruby comes home', 2025, 'P', 36, 'D'],
  ['Mum at seventy', 2025, 'P', 28, 'C'], ['Kyoto, the second time', 2025, 'L', 40, 'B'], ['Tyrol, March', 2024, 'P', 14, 'D'],
  ['Skye, wet and windy', 2024, 'P', 20, 'D'], ['Porto by tram', 2024, 'L', 28, 'A'],
  ['Sardinia, late September', 2024, 'P', 32, 'C'], ['The orchard, picked', 2024, 'L', 44, 'A'],
  ['Christmas at the lake', 2024, 'L', 48, 'A'], ['Dublin, on foot', 2023, 'L', 16, 'C'],
  ['Dolomites, hut to hut', 2023, 'S', 40, 'B'], ['Seoul, a week of neon', 2023, 'L', 20, 'A'],
  ['Cornwall with the cousins', 2023, 'P', 36, 'D'], ['Arizona, north rim', 2023, 'L', 28, 'A'], ['Hay week', 2023, 'S', 48, 'B'],
  ['Japan, in the rain', 2022, 'P', 16, 'A'], ['Faroe, eight days', 2022, 'P', 48, 'A'], ['Vienna in the cold', 2022, 'L', 24, 'B'],
  ['Canoe week', 2022, 'L', 24, 'A'], ['Biscuit at thirteen', 2022, 'S', 48, 'B'], ['Brittany, low tide', 2022, 'L', 20, 'A'],
  ['Zillertal', 2022, 'L', 20, 'A'], ['October', 2021, 'S', 14, 'D'], ['The year at home', 2021, 'P', 36, 'D'],
  ['Glen Coe, May', 2021, 'S', 32, 'B'], ['Moab', 2021, 'L', 40, 'B'], ['Edinburgh, Sundays', 2021, 'L', 48, 'A'],
  ['Lake house, summer', 2021, 'L', 48, 'B'], ['Utah, by Beetle', 2020, 'L', 12, 'A'], ['Lockdown garden', 2020, 'S', 36, 'D'],
  ['Joshua Tree', 2020, 'L', 48, 'B'], ['Walks from the door', 2020, 'L', 36, 'A'], ['Biscuit, eleven years', 2020, 'L', 28, 'A'],
  ['Night shift, Osaka', 2020, 'S', 20, 'D'], ['Iceland, ring road', 2019, 'L', 14, 'C'],
  ['Hong Kong, the rainy week', 2019, 'P', 40, 'C'], ['Stubai, new year', 2019, 'P', 32, 'C'], ['Maui', 2019, 'S', 36, 'D'],
  ['Paris, on foot', 2019, 'L', 32, 'B'], ['Vermont, peak week', 2019, 'S', 28, 'D'], ['The rose garden', 2019, 'S', 36, 'D'],
  ['Norway, fjord roads', 2018, 'P', 20, 'D'], ['Taipei by night', 2018, 'L', 44, 'A'], ['Zermatt', 2018, 'S', 20, 'D'],
  ['Sedona', 2018, 'L', 24, 'B'], ['The Algarve, off season', 2018, 'P', 24, 'C'], ['Berlin in black and white', 2018, 'L', 20, 'A'],
  ['Scotland, the north coast', 2017, 'P', 32, 'A'], ['Engadin', 2017, 'P', 24, 'C'], ['Biscuit at the sea', 2017, 'L', 32, 'B'],
  ['Shanghai, one umbrella', 2017, 'P', 28, 'C'], ['Adirondacks', 2017, 'S', 32, 'B'], ['Death Valley', 2017, 'L', 36, 'A'],
  ['New Zealand, south island', 2016, 'S', 20, 'D'], ['Kauai', 2016, 'L', 48, 'A'], ['Lyon', 2016, 'P', 20, 'C'],
  ['The first hens', 2016, 'P', 48, 'A'], ['Chamonix, January', 2016, 'L', 36, 'A'], ['Monument Valley', 2016, 'P', 36, 'D'],
  ['Honeymoon, Amalfi', 2015, 'S', 40, 'B'], ['The wedding, our version', 2015, 'P', 28, 'C'],
  ['Greenland, from the boat', 2015, 'S', 20, 'D'], ['Chicago, winter', 2015, 'P', 20, 'C'], ['Algonquin', 2015, 'L', 36, 'A'],
  ['Bangkok after dark', 2015, 'L', 32, 'B'], ['Patagonia', 2014, 'P', 48, 'C'], ['Arlberg', 2014, 'S', 48, 'B'],
  ['Baja by van', 2014, 'P', 40, 'C'], ['London, grey days', 2014, 'P', 44, 'C'], ['Finland, lake cabin', 2014, 'L', 44, 'A'],
  ['Biscuit, five', 2014, 'L', 28, 'A'], ['Alaska, the inside passage', 2013, 'S', 24, 'B'], ['Singapore', 2013, 'P', 20, 'D'],
  ['Garden, year one', 2013, 'S', 20, 'D'], ['Bryce and Zion', 2013, 'P', 40, 'A'], ['Bali', 2013, 'L', 20, 'A'],
  ['Prague in fog', 2013, 'P', 28, 'C'], ['Svalbard', 2012, 'P', 44, 'D'], ['Kitzbühel', 2012, 'P', 48, 'C'],
  ['New York, on foot', 2012, 'L', 44, 'A'], ['The Lakes, autumn', 2012, 'P', 40, 'A'], ['Sapporo, snow and neon', 2011, 'L', 48, 'B'],
  ['Canary Islands', 2011, 'S', 24, 'B'], ['Grand Canyon', 2011, 'P', 28, 'C'], ['Bavaria', 2011, 'P', 48, 'C'],
  ['Wales, in a tent', 2011, 'P', 40, 'A'], ['Hebrides', 2010, 'P', 36, 'D'], ['Glasgow', 2010, 'S', 36, 'D'],
  ['Sicily', 2010, 'P', 48, 'A'], ['Maine, October', 2010, 'L', 44, 'A'], ['The first one', 2009, 'P', 48, 'A'],
  ['Biscuit, puppy year', 2009, 'P', 40, 'A'], ['Venice in January', 2009, 'L', 40, 'A'],
]

/** Where the kit's eight stand in the hundred (one a year, 2026 to 2019). */
const EIGHT_AT = [0, 4, 10, 16, 22, 29, 35, 41]

/** The product's sample books (`sampleSite.ts`): each row takes one's cover, cloth, inks and papers in turn. */
function lookOf(i: number): SiteCatalogBook {
  // the sample site without a query is its catalog
  const { books } = sampleSiteInput('') as Extract<
    SitePageInput,
    { kind: 'catalog' }
  >
  const at = i % books.length
  return books.reduce((look, book, k) => (k === at ? book : look))
}

const slugOf = (title: string) =>
  title
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')

/** The origin over `https:`. */
const overHttps = (origin: string) =>
  origin.startsWith('http:') ? `https:${origin.slice('http:'.length)}` : origin

function entryOf(
  [title, year, fmt, pages, design]: Row,
  look: SiteCatalogBook,
): ShelfEntry {
  const id = slugOf(title)
  return {
    ...look,
    id,
    href: `#${id}`,
    title,
    pages,
    fmt: FMT[fmt],
    year,
    trimMm: TRIM[fmt],
    pageCount: pages,
    spine: { ...look.spine, text: title },
    design: DESIGN[design],
  }
}

/**
 * The kit's `sets.first(n)`: the first n of the eight up to 8, else of the hundred (n clamped to 0..100).
 * `appOrigin`: the page's own origin. The sample stands for a site the deployed app wrote, so its `Make your own`
 * leads there over `https:` as the kit's does (a site exported from `http:` has none).
 */
export function sampleShelf(n: number, appOrigin: string): SitePageInput {
  const count = Math.max(0, Math.min(HUNDRED.length, Math.floor(n) || 0))
  const rows =
    count <= EIGHT_AT.length
      ? HUNDRED.filter((_, at) => EIGHT_AT.includes(at)).slice(0, count)
      : HUNDRED.slice(0, count)
  return {
    kind: 'catalog',
    site: { ...SITE, madeWith: overHttps(appOrigin) },
    path: '',
    books: rows.map((row, i) => entryOf(row, lookOf(i))),
  }
}
