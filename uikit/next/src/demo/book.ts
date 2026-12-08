import { BOOK, type Photo, type SampleBook, type Spread } from "../book/demo/book"
import { paperOf } from "../book/demo/paper"
import { COVER, type Cover } from "../cover/demo/cover"
import { pagesWord, SAMPLE_BOOK } from "../frame/demo/sampleBook"
import type { CheckRow } from "../finish/demo/check"
import { FACTS } from "../finish/demo/words"
import { DEFAULT_MASTER, MASTER_OF } from "../masters/demo/masters"
import type { MasterState } from "../masters/demo/state"
import { photosById, sets } from "../shelf/demo/books"
import { siteSpreadOf } from "../shelf/demo/designed"
import { FORMATS, type Book, type Format, type Point, type Spread as SiteSpread } from "../shelf/site/engine"
import type { SampleBook as StartBook } from "../start/demo/library"

/* The demo's one book (Designer spec rd-demo 4.1, 4.5): what must be the same on every screen that shows it, the
   title, size, pages, cover, each spread's layout and photographs, the empty frames, the print shop, the folder.
   Kit only: the product keeps its own. */

/** The book open in the demo. */
export interface OpenBook {
  /** The tile's slug on Start (`my` for the Oahu book). */
  slug: string
  title: string
  /** As the size button reads it: `28 × 21 cm`. */
  size: string
  pages: number
  /** The photo folder the book was made from: `2026-02 Oahu`. */
  folder: string
  spreads: readonly Spread[]
  cover: Cover
  masters: MasterState
  /** The print shop's name in the facts (Book settings, Finish, Settings › Print shops). */
  shop: string
  /** Kept in the library: `false` for a book made with no library (the sample trip of the first run). */
  kept: boolean
  published: boolean
  /** Per spread: what Design keeps beyond the frames' boxes and photographs (spec 4.5), drawn in Design only. */
  design: Readonly<Record<number, unknown>>
}

/** The sample book the demo opens (`Oahu, February 2026`): rd-book's spreads, rd-cover's cover, rd-masters' start. */
export function sampleOpen(): OpenBook {
  return {
    slug: "my",
    title: SAMPLE_BOOK.title,
    size: SAMPLE_BOOK.size,
    pages: SAMPLE_BOOK.pages,
    folder: SAMPLE_BOOK.folder,
    spreads: BOOK.spreads,
    cover: COVER,
    masters: MASTER_OF,
    shop: FACTS[2],
    kept: true,
    published: true,
    design: {},
  }
}

/** An empty frame of the book: its spread, its frame in the layout, the page it lies on. */
export interface EmptyFrame {
  spread: number
  frame: number
  page: number
}

/** The book's empty frames in order (the tray's count, the cells' notes, Finish's row). A frame lies on the left
 *  page when its centre is in the spread's left half. */
export function emptyFrames(open: Pick<OpenBook, "spreads">): readonly EmptyFrame[] {
  return open.spreads.flatMap((s, spread) =>
    s.layout.frames.flatMap((f, frame) =>
      s.photos[frame] === null ? [{ spread, frame, page: spread * 2 + (f.x + f.w / 2 < 0.5 ? 1 : 2) }] : [],
    ),
  )
}

/** Finish's check rows for the book (Designer spec rd-demo 4.5): screen 13's, with the pages and the empty frames
 *  counted from the book (`N empty frame(s) on page P`, gone at 0); the ppi and overflow rows are sample copy. */
export function checkOf(open: Pick<OpenBook, "spreads" | "pages">): readonly CheckRow[] {
  const empty = emptyFrames(open)
  const pages = [...new Set(empty.map((e) => e.page))]
  const n = empty.length
  const frames = `${String(n)} empty ${n === 1 ? "frame" : "frames"}`
  const rows: CheckRow[] = [
    { kind: "fine", text: `${String(open.pages)} pages, within Generic's 20–120` },
    { kind: "look", text: "3 photos under 150 ppi", shows: "book:2" },
  ]
  const [first] = pages
  if (first !== undefined)
    rows.push(
      pages.length === 1
        ? { kind: "look", text: `${frames} on page ${String(first)}`, shows: `spread:${first}` as const }
        : { kind: "look", text: `${frames} on pages ${pages.join(", ")}`, shows: `book:${first}` as const },
    )
  rows.push({ kind: "look", text: "Text overflows on page 8", shows: "spread:8" })
  return rows
}

/** The book's three facts under its cover (Finish's `BookSide`): size, pages, print shop. */
export function factsOf(open: Pick<OpenBook, "size" | "pages" | "shop">): readonly [string, string, string] {
  return [open.size, pagesWord(open.pages), open.shop]
}

/** The title of a book made from a folder another book already took (Designer decision, spec 4.5): the title when
 *  it is free, else `Oahu, February 2026 (2)`, then `(3)`. */
export function secondTitle(title: string, taken: readonly string[]): string {
  if (!taken.includes(title)) return title
  let n = 2
  while (taken.includes(`${title} (${String(n)})`)) n += 1
  return `${title} (${String(n)})`
}

/** The page size as the size button reads it: `21 × 28 cm`. */
const sizeOf = (tile: Pick<StartBook, "page">) => `${String(tile.page.w)} × ${String(tile.page.h)} cm`

/** The shelf's series of the Oahu book (`my`, and `my-2`, … made again from its folder). */
const OAHU = "salt-water"

/** The series a tile's book is made from: its own slug, a duplicate's (`ruby-the-spaniel~9`) its original's, the
 *  Oahu book's and a book made from its folder `salt-water`. */
function seriesOf(slug: string): string {
  const own = slug.replace(/~\d+$/, "")
  return /^my(-\d+)?$/.test(own) ? OAHU : own
}

/** The shelf's planned book of a series (rd-shelf's sample library: the eight, and the hero for Oahu). */
function shelfBookOf(slug: string): Book {
  const series = seriesOf(slug)
  const own = series === OAHU ? undefined : sets.eight().find((b) => b.slug === series)
  const book = own ?? sets.hero()[0]
  if (!book) throw new Error("the shelf's sample library has no hero")
  return book
}

const pagesOf = (i: number) => `${String(i * 2 + 1)}–${String(i * 2 + 2)}`

/** A photograph of the shelf's library as rd-book's spreads hold it: the kit's 160 px file, its words, `focus`. */
function photoOf(id: string, focus: Point): Photo {
  const p = photosById[id]
  return { id, src: p?.src[160] ?? p?.src[640] ?? "", alt: p?.description ?? "", focus: { ...focus } }
}

/** A spread the shelf's engine planned, as rd-book's: its frames (the slots' boxes, in order) and photographs. */
function bookSpreadOf(sp: SiteSpread, i: number, slug: string): Spread {
  return {
    pages: pagesOf(i),
    layout: { id: `planned-${slug}-${String(i)}`, name: "As planned", frames: sp.slots.map(({ x, y, w, h }) => ({ x, y, w, h })) },
    photos: sp.slots.map((s) => (s.photoId === null ? null : photoOf(s.photoId, s.focus))),
  }
}

/** The book a tile on Start opens (Designer spec rd-demo 4.5 `openBook`, X11): the tile's title and size, and the
 *  book of its series as the shelf plans it, its spreads laid out from its own photographs, its cover (design,
 *  colour, photograph). The Oahu tile (and a book made from its folder) is the sample book. A series book has no
 *  master on any spread (master A's running head is the Oahu book's). */
export function bookOfSeries(tile: StartBook): OpenBook {
  const base = sampleOpen()
  const size = sizeOf(tile)
  if (seriesOf(tile.slug) === OAHU) return { ...base, slug: tile.slug, title: tile.title, size }
  const book = shelfBookOf(tile.slug)
  const spreads = book.spreads.map((sp, i) => bookSpreadOf(sp, i, book.slug))
  const shot = photosById[book.cover.photoId]
  return {
    ...base,
    slug: tile.slug,
    title: tile.title,
    size,
    pages: spreads.length * 2,
    folder: book.folder ?? tile.title,
    spreads,
    cover: {
      ...COVER,
      design: book.cover.design,
      colour: book.color,
      title: tile.title,
      photo: {
        ...photoOf(book.cover.photoId, shot?.focus ?? { x: 0.5, y: 0.5 }),
        ratio: shot?.ratio ?? 1,
        onPhoto: book.cover.onPhoto,
      },
    },
    masters: spreads.map(() => null),
  }
}

/** The engine's format of a size (`28 × 21 cm` landscape, `21 × 28 cm` portrait, else square). */
function formatOf(size: string): Format | null {
  const m = /^(\d+(?:\.\d+)?) × (\d+(?:\.\d+)?) cm$/.exec(size)
  if (!m) return null
  const w = Number(m[1])
  const h = Number(m[2])
  return w > h ? "landscape" : w < h ? "portrait" : "square"
}

/** The slug the site knows a book by: the series' for the book of the series, the tile's own for any other. */
function siteSlug(slug: string): string {
  if (slug === "my") return OAHU
  return slug.replace("~", "-")
}

/** The open book as the published site shows it (Designer spec rd-demo 4.1, rd-demo-1 4.6, X11): its series'
 *  book on the shelf with the session's title, size, cover colour and pages, every spread the paper the editor
 *  draws (`paperOf` on the spread's master) as it prints (`siteSpreadOf`): its frames and photographs, Design's
 *  layers, text frames and the master's items. A spread with no master item keeps the engine's own folios. */
export function siteBookOf(open: OpenBook): Book {
  const base = shelfBookOf(open.slug)
  const sample: SampleBook = { title: open.title, size: open.size, pages: open.pages, spreads: open.spreads }
  const photos: Book["photos"] = { ...base.photos }
  const last = base.spreads[base.spreads.length - 1]
  const spreads = open.spreads.map((sp, i): SiteSpread => {
    for (const p of sp.photos) {
      const known = p ? photosById[p.id] : undefined
      if (p && known && !photos[p.id]) photos[p.id] = { ratio: known.ratio, focus: { ...known.focus }, span: known.gutterSafe }
    }
    const under = base.spreads[i] ?? (last ? { ...last, id: `${last.id}+${String(i)}`, label: pagesOf(i) } : null)
    if (!under) throw new Error("the shelf's book has no spread")
    const master = i < open.masters.length ? (open.masters[i] ?? null) : DEFAULT_MASTER
    const drawn = siteSpreadOf(paperOf(sample, i, master), under, sp.layout.frames)
    if (drawn.items?.length) return drawn
    const { items: _none, ...folios } = drawn
    return folios
  })
  const format = formatOf(open.size) ?? base.format
  return {
    ...base,
    slug: siteSlug(open.slug),
    title: open.title,
    format,
    page: { ...FORMATS[format] },
    photos,
    spreads,
    pageCount: open.pages,
    color: open.cover.colour,
    cover: { ...base.cover, title: open.title, color: open.cover.colour },
  }
}

/** The published site's books (Designer spec rd-demo 4.5 `toSite`, 5 Site): the open book first, in the hand
 *  (when it is published), then every other book of the library, last edited first, each its tile's book. */
export function siteBooksOf(tiles: readonly StartBook[], open: OpenBook | null): Book[] {
  const mine = open?.published ? [siteBookOf(open)] : []
  const rest = [...tiles]
    .filter((t) => t.slug !== open?.slug)
    .sort((a, b) => b.edited - a.edited)
    .map((t) => siteBookOf(bookOfSeries(t)))
  return [...mine, ...rest]
}
