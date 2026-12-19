// The sample books (spec rd-shelf 2, "how the kit holds a hundred books"): the Studio's core/books.js (eight on the
// shelf and the hero book Preview shows) plus the tables of editor/full/screens/_shelf-hundred.js, ported line by
// line. Nothing is planned on import: each set is planned by the ported planBook on first use, as the Studio does.
// Sets: `one` (_shelf-one.js), `eight` (the demo), `first(n)` (of the eight up to 8, else of the hundred), `hero`
// (_shelf-hero.js). Sample content: Nora Vale is not a real person.
import { isSample, photoSrc } from "../../sample/photos"
import { PHOTOS as SAMPLE_PHOTOS, WIDTHS as SAMPLE_WIDTHS } from "../../sample/thailand.data"
import { knowFiles } from "../site/book3d"
import { guessTitle, planBook, type Book, type CoverDesign, type Format, type Photo, type PhotosById } from "../site/engine"
import { designedHero, SAMPLE_SLUG, sampleHero } from "./designed"
import { MANIFEST } from "./manifest"
import type { ManifestPhoto, ManifestSeries } from "./manifestTypes"

export const OWNER = {
  name: "Nora Vale",
  line: "Trips, a dog and the odd city, printed so they get looked at.",
}

interface SeriesConfig {
  folder?: string
  title?: string
  year?: number
  exclude?: string[]
  gutterSafe?: string[]
  noCrop?: string[]
  focus?: Record<string, [number, number]>
  spare?: string[]
  format?: Format
  coverDesign?: CoverDesign
  color?: string
  cover?: string
  pages?: number
  seed?: number
  note?: string
  captions?: Record<string, string>
}

// Per-series book settings. `cover` is the photo number inside the series; captions are keyed the same way.
// Anything missing falls back to the library's own title ideas and the engine's defaults.
// The hero is the sample book `Thailand, summer 2026` (`designed.ts`), not a series of this library.
const CONFIG: Record<string, SeriesConfig> = {
  "ruby-the-spaniel": {
    title: "Ruby",
    year: 2026,
    format: "square",
    coverDesign: "B",
    color: "#7b2d26",
    cover: "09",
    // a dog sits in the middle of nearly every frame: none of them goes across the fold
    gutterSafe: [],
    pages: 14,
    note: "Her first year: the sofa, the long grass, first snow, first sea.",
    captions: { "02": "Eleven weeks old", "12": "First snow, December", "16": "The lake at dusk, August" },
  },
  "the-garden-year": {
    title: "The garden year",
    year: 2025,
    format: "portrait",
    coverDesign: "B",
    color: "#2f4a3a",
    cover: "15",
    // 01 and 02 are the front and the portico of a stately home, 11 is a pen of ear-tagged calves:
    // none of them is anybody's mum's garden
    exclude: ["01", "02", "11"],
    // the stubble field has nothing on the centre line (the big bale sits well to the right of it)
    gutterSafe: ["16"],
    pages: 12,
    note: "Mum's garden and the fields behind it, from the first roses in May to the last of the hay.",
    captions: { "03": "The greenhouse in May", "09": "The first apples", "10": "The hens found the orchard" },
  },
  "tyrol-in-march": {
    title: "Tyrol, March",
    year: 2024,
    format: "portrait",
    coverDesign: "D",
    cover: "16",
    // 04 and 11 are the same snowy forest track twice: one stays
    exclude: ["11"],
    // ridges and cloud with nothing on the centre line
    gutterSafe: ["01", "10", "16"],
    pages: 14,
    note: "The last week of winter above Innsbruck. Cloud most days, one clear morning.",
    captions: { "05": "Achensee, not yet frozen over", "09": "Waiting for the cloud to lift", "16": "The clear morning" },
  },
  "dublin-black-and-white": {
    title: "Dublin, on foot",
    year: 2023,
    format: "landscape",
    coverDesign: "C",
    color: "#1d1d1f",
    cover: "05",
    pages: 16,
    note: "One winter, one lens, mostly along the quays before work.",
    captions: { "02": "Ha'penny Bridge, 8 January", "09": "North Wall Quay", "16": "Sandymount Strand, low tide" },
  },
  "tokyo-in-the-rain": {
    title: "Japan, in the rain",
    year: 2022,
    format: "portrait",
    coverDesign: "A",
    color: "#232b45",
    cover: "02",
    // the temple roof and every street scene have their subject in the middle
    gutterSafe: [],
    pages: 16,
    note: "Ten days, nine of them wet. Asakusa, Shinjuku, then south to Osaka.",
    captions: { "01": "Sensō-ji, the first afternoon", "08": "Chūō line, 7:52", "12": "Dōtonbori, Osaka" },
  },
  "october-by-the-lake": {
    title: "October",
    year: 2021,
    format: "square",
    coverDesign: "D",
    color: "#b4532a",
    cover: "01",
    // 03 is the cover's tree again, from two steps back
    exclude: ["03"],
    // sky between two branches, and the forest from straight above: nothing to lose in the fold
    gutterSafe: ["06", "07"],
    pages: 14,
    note: "Up north for the colour, the week it peaked.",
    captions: { "02": "Before seven, nobody on the lake", "09": "County road, from the drone", "12": "First frost" },
  },
  "red-rock-road": {
    title: "Utah, by Beetle",
    year: 2020,
    format: "landscape",
    coverDesign: "A",
    color: "#6f93ad",
    cover: "01",
    // 12 is a turquoise lake shore from somewhere else; 03 is the tail of a Volkswagen fastback, a different
    // car from the Beetle in 02. The Beetle photo is shown whole, never cropped to a page
    exclude: ["03", "12"],
    noCrop: ["02"],
    // open desert, horizon to horizon
    gutterSafe: ["05"],
    pages: 12,
    note: "Nine days, one borrowed Volkswagen, Capitol Reef and back.",
    captions: { "02": "The Beetle, day one", "08": "Tom on the second pitch", "14": "Last light on the ridge" },
  },
  "iceland-by-defender": {
    title: "Iceland, ring road",
    year: 2019,
    format: "landscape",
    coverDesign: "C",
    color: "#d0a637",
    cover: "04",
    // 12 is a hillside of conifer forest in cloud: not this island
    exclude: ["12"],
    // ridges and a lake at sunset, nothing on the centre line
    gutterSafe: ["05", "16"],
    pages: 14,
    note: "Eleven days on the ring road in a rented Defender, then north for the snow.",
    captions: { "03": "The Defender, somewhere past Vík", "09": "F208, an hour without another car", "14": "The long way home" },
  },
}

// The library as the books use it: a series without the photos its book leaves out, and with the marks made
// by hand on single photos:
//   exclude    photo numbers the book does not use
//   gutterSafe photo numbers that may run across two pages (then every other photo of the series may not)
//   noCrop     photo numbers that are always shown whole, in a frame of their own shape
//   focus      { "07": [x, y] } the point of a photo that must stay in view when it is cropped (0..1)
const SERIES: ManifestSeries[] = MANIFEST.series.map((s) => {
  const cfg = CONFIG[s.slug] || {}
  const nn = (p: ManifestPhoto) => p.id.slice(p.id.lastIndexOf("/") + 1)
  let photos = cfg.exclude ? s.photos.filter((p) => !cfg.exclude?.includes(nn(p))) : s.photos
  if (cfg.gutterSafe) photos = photos.map((p) => ({ ...p, gutterSafe: !!cfg.gutterSafe?.includes(nn(p)) }))
  if (cfg.noCrop) photos = photos.map((p) => (cfg.noCrop?.includes(nn(p)) ? { ...p, noCrop: true } : p))
  const focus = cfg.focus
  if (focus) photos = photos.map((p) => (focus[nn(p)] ? { ...p, focus: { x: focus[nn(p)][0], y: focus[nn(p)][1] } } : p))
  return photos === s.photos ? s : { ...s, photos }
})
export const photosById: PhotosById = {}
for (const s of SERIES) for (const p of s.photos) photosById[p.id] = p
// The sample book `Thailand, summer 2026` (Designer Spec rd-demo-book): the hero's frames name its pictures
// `thailand/NN`; the site reads them from the sample's host at its four widths, ground = the picture's tone (Designer Spec rd-demo-book-1 1).
const sampleAt = (p: (typeof SAMPLE_PHOTOS)[number]): Photo => ({
  id: `thailand/${p.id}`,
  ratio: Math.round((p.w / p.h) * 10000) / 10000,
  src: Object.fromEntries(SAMPLE_WIDTHS.map((w) => [w, photoSrc(p.id, w)])),
  dominant: p.dominant,
  tone: p.tone,
  palette: [p.dominant],
  focus: { x: 0.5, y: 0.5 },
  description: p.alt,
})
for (const p of SAMPLE_PHOTOS) photosById[`thailand/${p.id}`] = sampleAt(p)
export const seriesBySlug: Record<string, ManifestSeries> = Object.fromEntries(SERIES.map((s) => [s.slug, s]))

/** Who took the sample book's pictures and on what terms (hand-off rd-demo-book 4.9 and its names default). */
export const SAMPLE_AUTHOR = "the author"
export const SAMPLE_LICENCE = "Not licensed for reuse"
/** The sample book's pictures as one series of the library: the hundred's books by the sea are made from them, the
 *  series they had left the kit (Designer Spec rd-demo-book 2). Not a book of the eight. */
const SAMPLE_SERIES: ManifestSeries = {
  slug: "thailand",
  role: "shelf",
  titleIdeas: [],
  photographer: { name: SAMPLE_AUTHOR, profileUrl: "" },
  licence: SAMPLE_LICENCE,
  coverCandidates: [],
  photos: SAMPLE_PHOTOS.map((p) => ({ ...sampleAt(p), w: p.w, h: p.h, author: SAMPLE_AUTHOR, licence: SAMPLE_LICENCE, pageUrl: "" })),
}

// The kit holds a 1600 file only for the photographs of three books: the object asks the others at 640.
const BIG = new Set(MANIFEST.series.flatMap((s) => s.photos.flatMap((p) => (p.src[1600] ? [p.src[1600].replace(/^\.\//, "")] : []))))
/** Which files the sample library has (the site's `knowFiles` rule): every sample picture at its four widths (its
 *  host has them, spec rd-demo-book 2), and the 1600 files of the kit's three books. */
export const sampleFiles = (url: string): boolean => {
  if (isSample(url)) return true
  const m = /shelf\/[^/]+\/\d+-1600\.webp$/.exec(url)
  return !!m && BIG.has(m[0])
}
// the mounts give it again; set here too for the kit's stages that draw the object without a mount (Poses, Gather)
knowFiles(sampleFiles)

// Order on the shelf, newest first; unknown series are appended in manifest order.
const SHELF_ORDER = [
  "ruby-the-spaniel", // 2026
  "the-garden-year", // 2025
  "tyrol-in-march", // 2024
  "dublin-black-and-white", // 2023
  "tokyo-in-the-rain", // 2022
  "october-by-the-lake", // 2021
  "red-rock-road", // 2020
  "iceland-by-defender", // 2019
]

// A book's seed comes from its slug, so adding a series to the library never reshuffles the others.
const seedOf = (slug: string) => Array.from(slug).reduce((h, ch) => (h * 31 + ch.charCodeAt(0)) % 9973, 7) + 1

/** The planner's options for a series: its config first, then the folder name, the title ideas and the defaults. */
function optsFor(series: ManifestSeries, cfg: SeriesConfig, index: number, coverPhotoId: string) {
  const id = (nn: string) => `${series.slug}/${nn}`
  const captions = Object.fromEntries(Object.entries(cfg.captions || {}).map(([nn, text]) => [id(nn), text]))
  const guess = cfg.folder ? guessTitle(cfg.folder) : null
  return {
    slug: series.slug,
    title: cfg.title || (guess && guess.title) || series.titleIdeas[0] || series.slug,
    year: cfg.year || (guess && guess.year) || 2026 - (index % 6),
    format: cfg.format || (["landscape", "square", "portrait"] as const)[index % 3],
    coverDesign: cfg.coverDesign || (["A", "B", "C", "D"] as const)[index % 4],
    coverPhotoId,
    color: cfg.color,
    pages: cfg.pages,
    seed: cfg.seed || seedOf(series.slug),
    note: cfg.note || "",
    captions,
  }
}

function bookFor(series: ManifestSeries, index: number): Book {
  const cfg = CONFIG[series.slug] || {}
  const id = (nn: string) => `${series.slug}/${nn}`
  const coverPhotoId = cfg.cover ? id(cfg.cover) : series.coverCandidates[0] || series.photos[0].id
  const opts = optsFor(series, cfg, index, coverPhotoId)
  let photos: ManifestPhoto[] = series.photos
  let book = planBook(photos, opts)
  // The cover photograph is not shown again on the first two spreads: inside, it comes later in the book.
  const coverAt = () => book.spreads.findIndex((sp) => sp.photoIds.includes(coverPhotoId))
  for (let tries = 0; tries < 8 && coverAt() >= 0 && coverAt() < 2; tries++) {
    const rest = series.photos.filter((p) => p.id !== coverPhotoId)
    const opening = book.spreads.slice(0, 2).reduce((n, sp) => n + sp.photoIds.filter((pid) => pid !== coverPhotoId).length, 0)
    const k = Math.min(rest.length, opening + 1 + tries)
    photos = [...rest.slice(0, k), series.photos.find((p) => p.id === coverPhotoId) as ManifestPhoto, ...rest.slice(k)]
    book = planBook(photos, opts)
  }
  book.role = series.role || (series.photos.length >= 30 ? "hero" : "shelf")
  book.folder = cfg.folder || null
  book.spare = (cfg.spare || []).map(id)
  return book
}

const once = <T>(make: () => T): (() => T) => {
  let v: T | undefined
  return () => (v ??= make())
}

const all = once(() => {
  const books = SERIES.map(bookFor)
  books.sort((a, b) => {
    const ia = SHELF_ORDER.indexOf(a.slug),
      ib = SHELF_ORDER.indexOf(b.slug)
    return (ia < 0 ? 99 : ia) - (ib < 0 ? 99 : ib) || +b.year - +a.year
  })
  return books
})
const EIGHT = once(() => all().filter((b) => b.role !== "hero"))
/** The sample book `Thailand, summer 2026` at rest, every spread from the kit's paper (Designer Spec rd-demo-book 4). */
const HERO = once(sampleHero)
/** The hero with pages 7–8 as Design left them in the editor (Designer spec rd-demo-1 4.6: view 4; the R2 state of
 *  `A spread made in Design`). */
const DESIGNED = once(designedHero)

/* ───────── _shelf-hundred.js: the eight at their years and ninety-two more from the same nine series ───────── */

const S: Record<string, string> = { d: "dublin-black-and-white", i: "iceland-by-defender", o: "october-by-the-lake", u: "red-rock-road", r: "ruby-the-spaniel", s: SAMPLE_SERIES.slug, g: "the-garden-year", t: "tokyo-in-the-rain", y: "tyrol-in-march" }
// year: [title, series] in the order they stand on the shelf, after that year's book from the demo if it has one
const MORE: Record<number, [string, string][]> = {
  2026: [["Krabi, February", "s"], ["Tom at forty", "u"], ["The allotment, spring", "g"]],
  2025: [["Lisbon, four days", "d"], ["Lofoten in June", "i"], ["Ruby comes home", "r"], ["Mum at seventy", "g"], ["Kyoto, the second time", "t"]],
  2024: [["Skye, wet and windy", "i"], ["Porto by tram", "d"], ["Sardinia, late September", "s"], ["The orchard, picked", "g"], ["Christmas at the lake", "o"]],
  2023: [["Dolomites, hut to hut", "y"], ["Seoul, a week of neon", "t"], ["Cornwall with the cousins", "s"], ["Arizona, north rim", "u"], ["Hay week", "g"]],
  2022: [["Faroe, eight days", "i"], ["Vienna in the cold", "d"], ["Canoe week", "o"], ["Biscuit at thirteen", "r"], ["Brittany, low tide", "s"], ["Zillertal", "y"]],
  2021: [["The year at home", "g"], ["Glen Coe, May", "i"], ["Moab", "u"], ["Edinburgh, Sundays", "d"], ["Lake house, summer", "o"]],
  2020: [["Lockdown garden", "g"], ["Joshua Tree", "u"], ["Walks from the door", "o"], ["Biscuit, eleven years", "r"], ["Night shift, Osaka", "t"]],
  2019: [["Hong Kong, the rainy week", "t"], ["Stubai, new year", "y"], ["Maui", "s"], ["Paris, on foot", "d"], ["Vermont, peak week", "o"], ["The rose garden", "g"]],
  2018: [["Norway, fjord roads", "i"], ["Taipei by night", "t"], ["Zermatt", "y"], ["Sedona", "u"], ["The Algarve, off season", "s"], ["Berlin in black and white", "d"]],
  2017: [["Scotland, the north coast", "i"], ["Engadin", "y"], ["Biscuit at the sea", "r"], ["Shanghai, one umbrella", "t"], ["Adirondacks", "o"], ["Death Valley", "u"]],
  2016: [["New Zealand, south island", "i"], ["Kauai", "s"], ["Lyon", "d"], ["The first hens", "g"], ["Chamonix, January", "y"], ["Monument Valley", "u"]],
  2015: [["Honeymoon, Amalfi", "s"], ["The wedding, our version", "g"], ["Greenland, from the boat", "i"], ["Chicago, winter", "d"], ["Algonquin", "o"], ["Bangkok after dark", "t"]],
  2014: [["Patagonia", "i"], ["Arlberg", "y"], ["Baja by van", "u"], ["London, grey days", "d"], ["Finland, lake cabin", "o"], ["Biscuit, five", "r"]],
  2013: [["Alaska, the inside passage", "i"], ["Singapore", "t"], ["Garden, year one", "g"], ["Bryce and Zion", "u"], ["Bali", "s"], ["Prague in fog", "d"]],
  2012: [["Svalbard", "i"], ["Kitzbühel", "y"], ["New York, on foot", "d"], ["The Lakes, autumn", "o"]],
  2011: [["Sapporo, snow and neon", "t"], ["Canary Islands", "s"], ["Grand Canyon", "u"], ["Bavaria", "y"], ["Wales, in a tent", "i"]],
  2010: [["Hebrides", "i"], ["Glasgow", "d"], ["Sicily", "s"], ["Maine, October", "o"]],
  2009: [["The first one", "g"], ["Biscuit, puppy year", "r"], ["Venice in January", "d"]],
} // prettier-ignore

const hash = (s: string) => Array.from(s).reduce((h, ch) => (h * 31 + ch.charCodeAt(0)) % 9973, 7)
const slugOf = (t: string) =>
  t
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")

const HUNDRED = once(() => {
  const eight = EIGHT()
  const taken = new Set(eight.map((b) => b.cover.photoId))
  function extra(title: string, key: string, year: number): Book {
    const series = S[key] === SAMPLE_SERIES.slug ? SAMPLE_SERIES : seriesBySlug[S[key]]
    const h = hash(title)
    const photos = series.photos
    const at = Math.max(
      0,
      photos.findIndex((p) => !taken.has(p.id)),
    )
    const cover = photos[at]
    taken.add(cover.id)
    // a short plan is enough for a book that only stands on the shelf: its cover and five photographs after it
    const some = [cover, ...photos.filter((p) => p.id !== cover.id).slice(h % 5, (h % 5) + 5)]
    const book = planBook(some, {
      slug: slugOf(title),
      title,
      year,
      format: (["landscape", "portrait", "square", "landscape", "portrait"] as const)[h % 5],
      coverDesign: "AADBCADBAC"[h % 10] as CoverDesign,
      coverPhotoId: cover.id,
      seed: h + 1,
    })
    book.pageCount = 20 + 4 * (h % 8) // 20 to 48 pages: the spines differ in thickness
    book.role = "shelf"
    return book
  }
  const books: Book[] = []
  for (const year of Object.keys(MORE)
    .map(Number)
    .sort((a, b) => b - a)) {
    const own = eight.find((b) => +b.year === year)
    if (own) books.push(own)
    for (const [title, key] of MORE[year]) books.push(extra(title, key, year))
  }
  return books
})

/** The sets the scenarios take (spec rd-shelf 2). Each is planned on first use and kept. */
export const sets = {
  /** _shelf-one.js: the newest book of the accepted demo, alone. */
  one: (): Book[] => EIGHT().slice(0, 1),
  /** The accepted demo's eight. */
  eight: (): Book[] => EIGHT(),
  /** The first n of the eight (3, 6), or of the hundred (12, 30, 100). */
  first: (n: number): Book[] => (n <= 8 ? EIGHT().slice(0, n) : HUNDRED().slice(0, n)),
  /** _shelf-hero.js: the book the editor is working on, "Thailand, summer 2026", the book Preview shows. */
  hero: (): Book[] => [HERO()],
  /** The hero with its pages 7–8 as Design left them (Designer spec rd-demo-1 4.6). */
  designed: (): Book[] => [DESIGNED()],
  /** The sample book in hand, then the accepted demo's eight (hand-off rd-demo-book 3, `Published site`). */
  sample: (): Book[] => [HERO(), ...EIGHT()],
}

/** The line under a book's colophon naming its photographs (the demo's `creditOf`, shelf/app.js); the sample book's
 *  (and a book made from its folder on the site) names its author as the hand-off does (rd-demo-book 4.9). */
export function creditOf(book: Book): string {
  if (book.slug === SAMPLE_SLUG) return `Photographs by ${SAMPLE_AUTHOR}`
  const s = seriesBySlug[book.slug]
  const c = s && s.photographer
  if (!c) return ""
  return `Photographs: ${c.name}${s.licence ? ", " + s.licence : ""}`
}
