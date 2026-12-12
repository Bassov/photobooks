import { BOOK, bookPhotoId, type Photo, type SampleBook, type Spread } from "../book/demo/book"
import type { Frame } from "../book/demo/layouts"
import { masterAt, masterItems, type PaperLayer, paperOf, type StyleLook } from "../book/demo/paper"
import type { SpreadPanelState } from "../design/demo/spreadPanel"
import { COVER, type Cover } from "../cover/demo/cover"
import {
  bookSpread,
  type DesignFrame,
  GRID_A,
  type MasterItemData,
  SPREADS,
} from "../design/demo/spreads"
import type { Crop } from "../book/SpreadPaper/SpreadPaper"
import type { Angles, Crops, DesignOpen, Styles } from "../design/demo/state"
import type { FrameStyle } from "../design/demo/styles"
import { pagesWord, SAMPLE_BOOK } from "../frame/demo/sampleBook"
import type { CheckRow } from "../finish/demo/check"
import { FACTS } from "../finish/demo/words"
import { DEFAULT_MASTER, type Master, MASTER_OF, MASTERS } from "../masters/demo/masters"
import type { MasterState } from "../masters/demo/state"
import { photosById, sets } from "../shelf/demo/books"
import { siteSpreadOf } from "../shelf/demo/designed"
import { COVER_DESIGN } from "../sample/book"
import { FORMATS, type Book, type Format, type Point, type Spread as SiteSpread } from "../shelf/site/engine"
import type { SampleBook as StartBook } from "../start/demo/library"
import { FACTS as SAMPLE_FACTS, SPREADS as SAMPLE_SPREADS } from "../sample/book"
import { photoSrc } from "../sample/photos"
import { PHOTOS } from "../sample/thailand.data"

/* The sample book's photographs as the site's engine reads them, in the shelf's one table (`photosById`), so that
   Preview and the site draw the session's spreads (`thailand/05` …); the hero's own book from the module is B9's. */
for (const p of PHOTOS) {
  const id = bookPhotoId(p.id)
  photosById[id] ??= {
    id,
    ratio: p.w / p.h,
    src: { 160: photoSrc(p.id, 160), 640: photoSrc(p.id, 640), 1600: photoSrc(p.id, 1600), 3840: photoSrc(p.id, 3840) },
    dominant: p.dominant,
    palette: [p.dominant],
    focus: { x: 0.5, y: 0.5 },
    description: p.alt,
  }
}

/* The demo's one book (Designer spec rd-demo 4.1, 4.5): what must be the same on every screen that shows it, the
   title, size, pages, cover, each spread's layout and photographs, the empty frames, the print shop, the folder.
   Kit only: the product keeps its own. */

/** The book open in the demo. */
export interface OpenBook {
  /** The tile's slug on Start (`my` for the sample book). */
  slug: string
  title: string
  /** As the size button reads it: `28 × 21 cm`. */
  size: string
  pages: number
  /** The photo folder the book was made from: `Thailand 2026`. */
  folder: string
  spreads: readonly Spread[]
  cover: Cover
  masters: MasterState
  /** The print shop's name in the facts (Book settings, Finish, Settings › Print shops). */
  shop: string
  /** Kept in the library: `false` for a book made with no library (the sample trip of the first run). */
  kept: boolean
  published: boolean
  /** The book's masters as edited through Masters (names, grids, texts, page numbers); each spread's master is
   *  `masters`. What Design made on a spread is the spread's `made` (spec rd-demo-1 4.7). */
  masterList: readonly Master[]
  /** Design's Spread panel (Master, Grid, Background) of each spread Design changed, by index: Design opens the
   *  spread with it again. Its master is the spread's `masters` entry too. */
  panels?: Readonly<Record<number, SpreadPanelState>>
}

/** The open book with the Spread panels Design left (rd-design 4.7, item demo-design-menu-spread): each changed
 *  spread's master goes into `masters`, which every screen draws (Arrange, the whole book, Preview, the site); the
 *  panel is kept for Design's next visit. */
export function withPanels(open: OpenBook, panels: Readonly<Record<number, SpreadPanelState>>): OpenBook {
  const paper = paperBookOf(open)
  const masters = open.spreads.map((_, i) => {
    const panel = panels[i]
    return panel ? panel.master : masterAt(paper, i, DEFAULT_MASTER)
  })
  return { ...open, masters, panels: { ...open.panels, ...panels } }
}

/** A master's items on spread `index` of the open book (A's by default), as Design draws them when its panel picks
 *  that master: rd-book's paper draws A's, none for another master. */
export function masterItemsOf(open: OpenBook, index: number, master: string = DEFAULT_MASTER): readonly MasterItemData[] {
  return designSpreadOf(paperBookOf(open), index, master).spread.items
}

/** The sample book the demo opens (`Thailand, summer 2026`, hand-off rd-demo-book 4): rd-book's spreads, rd-cover's
 *  cover, rd-masters' start, each derived from `sample/`. */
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
    masterList: MASTERS,
  }
}

/** The open book as rd-book's frames and papers take it: its spreads, each spread's master and the masters as
 *  edited (a master's page numbers off), so every paper of the book draws them. */
export function paperBookOf(open: OpenBook): SampleBook {
  const { title, size, pages, spreads, masters, masterList } = open
  return { title, size, pages, spreads, masters, masterList }
}

/** The ids Design gives a spread's frames by their slot (Designer spec rd-design 2): pages 7–8 and 11–12 Design's
 *  own drawing's (`hero`, `s1` …; `p11`, `p12`) while the layout has as many frames, else `frame-1`, `frame-2` … */
function frameIds(spread: Spread, index: number): string[] {
  const own = SPREADS[index]?.frames.filter((f) => f.kind !== "text").map((f) => f.id) ?? []
  const n = spread.layout.frames.length
  return Array.from({ length: n }, (_, slot) => (own.length === n ? own[slot] : undefined) ?? `frame-${String(slot + 1)}`)
}

/** A frame style from the paper's numbers (`custom` when the paper names no style). */
const styleOf = (layer: { look?: StyleLook; styleKey?: string }): FrameStyle | null =>
  layer.look ? { key: layer.styleKey ?? "custom", look: layer.look } : null

/** Spread `index` of `book` as Design opens it (Designer spec rd-demo 4.5 `designSpreadOf`, rd-demo-1 4.7): any
 *  spread. Its frames are the paper's layers, the back first: a photo frame at its box (Design's moved box, else
 *  the layout's) with its slot's photograph, turn and style; a text frame with its lines. The master's items as the
 *  spread has them, each with its tag (a moved one spells its master out). Pages 7–8 and 11–12 keep the ids, grid
 *  and guides of Design's own drawing; any other spread master A's grid and no guide. */
export function designSpreadOf(book: SampleBook, index: number, master: string | null): DesignOpen {
  const spread = book.spreads[index]
  if (!spread) return { spread: bookSpread(index), angles: {}, styles: {} }
  const paper = paperOf(book, index, master)
  const ids = frameIds(spread, index)
  const angles: Record<string, number> = {}
  const styles: Record<string, FrameStyle> = {}
  const crops: Record<string, Crop> = {}
  const frames = paper.layers.map((layer): DesignFrame => {
    if (layer.kind === "text") {
      if (layer.angle) angles[layer.id] = layer.angle
      return { id: layer.id, kind: "text", ...layer.box, lines: layer.lines, textStyle: layer.textStyle }
    }
    const id = ids[layer.slot] ?? `frame-${String(layer.slot + 1)}`
    const box = layer.box ?? spread.layout.frames[layer.slot] ?? { x: 0, y: 0, w: 0, h: 0 }
    const photo = paper.photos[layer.slot] ?? undefined
    if (layer.angle) angles[id] = layer.angle
    const style = styleOf(layer)
    if (style) styles[id] = style
    if (layer.crop) crops[id] = layer.crop
    return { id, kind: photo ? "photo" : "empty", x: box.x, y: box.y, w: box.w, h: box.h, photo }
  })
  const own = SPREADS[index]
  const plain = masterItems(index, null)
  const items = paper.items.map(
    (item): MasterItemData => ({
      ...item,
      tag: plain.some((p) => p.id === item.id && p.x !== item.x) ? `from master ${master ?? "A"}` : (master ?? "A"),
    }),
  )
  return {
    spread: {
      index,
      pages: spread.pages,
      frames,
      master,
      items,
      grid: own?.grid ?? GRID_A,
      guides: own?.guides ?? [],
    },
    angles,
    styles,
    crops,
  }
}

/** A crop that changes nothing (`SpreadPaper`'s `NO_CROP`): not written on the paper. */
const asPlaced = (c: Crop) =>
  c.zoom === 100 &&
  c.x === 0 &&
  c.y === 0 &&
  c.turn === 0 &&
  !c.focus &&
  !c.straighten &&
  !c.flipH &&
  !c.flipV &&
  (!c.adjust || Object.values(c.adjust).every((v) => v === 0))

const sameBox = (a: Frame, b: Frame) => a.x === b.x && a.y === b.y && a.w === b.w && a.h === b.h

/** Spread `index` as Design leaves it (Designer spec rd-demo 4.5, rd-demo-1 4.7: leaving Design writes it back):
 *  `frames` in the stack's order (the back first), their turns and styles. The photo frames that were the layout's
 *  keep their slots in order, a frame Design made takes the next one (the layout then is the spread's own, its id
 *  `~designed`); each slot's photograph is its frame's. `made` holds the layers in that order with a box only where
 *  Design moved or sized the frame, the turns, the styles, each photo's crop (`crops` by frame id: pan, zoom,
 *  Straighten, turn, flips, Adjust; one that changes nothing is not written) and the text frames; the master's items
 *  stay as the spread had them. A spread with level frames in the layout's order, no crop, no text and no items of
 *  its own has none. */
export function madeSpreadOf(
  was: Spread,
  index: number,
  frames: readonly DesignFrame[],
  angles: Angles,
  styles: Styles,
  crops: Crops = {},
): Spread {
  const ids = frameIds(was, index)
  const photos = frames.filter((f) => f.kind !== "text")
  const old = ids.flatMap((id) => photos.filter((f) => f.id === id))
  const made = photos.filter((f) => !ids.includes(f.id))
  const slots = [...old, ...made]
  const same = made.length === 0 && old.length === ids.length
  const boxOf = (f: DesignFrame): Frame => {
    const k = ids.indexOf(f.id)
    const frame = k < 0 ? undefined : was.layout.frames[k]
    return frame ?? { x: f.x, y: f.y, w: f.w, h: f.h }
  }
  const layout = same
    ? was.layout
    : { ...was.layout, id: `${was.layout.id.replace(/~designed$/, "")}~designed`, frames: slots.map(boxOf) }
  const layers = frames.map((f): PaperLayer => {
    const angle = angles[f.id] ?? 0
    const box = { x: f.x, y: f.y, w: f.w, h: f.h }
    if (f.kind === "text")
      return {
        kind: "text",
        id: f.id,
        box,
        lines: f.lines ?? [],
        textStyle: f.textStyle ?? "title",
        ...(angle ? { angle } : {}),
      }
    const slot = slots.indexOf(f)
    const style = styles[f.id]
    const look = style && (style.key !== "none" || style.look.mat || style.look.line || style.look.corners)
    const crop = f.kind === "photo" ? crops[f.id] : undefined
    return {
      kind: "frame",
      slot,
      ...(sameBox(box, layout.frames[slot] ?? box) ? {} : { box }),
      ...(angle ? { angle } : {}),
      ...(look ? { look: style.look } : {}),
      ...(look && style.key !== "none" && style.key !== "custom" ? { styleKey: style.key } : {}),
      ...(crop && !asPlaced(crop) ? { crop } : {}),
    }
  })
  const items = was.made?.items
  const level =
    layers.length === slots.length &&
    layers.every((l, k) => l.kind === "frame" && l.slot === k && Object.keys(l).length === 2)
  const { made: _was, ...rest } = was
  const spread: Spread = { ...rest, layout, photos: slots.map((f) => f.photo ?? null) }
  return level && !items ? spread : { ...spread, made: { layers, ...(items ? { items } : {}) } }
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

/** The sample book's low-res photographs and the first page of the spread the first lies on (87: pages 107–108). */
const LOW_RES = SAMPLE_FACTS.lowRes.length
const LOW_RES_PAGE =
  SAMPLE_SPREADS.find((s) => s.frames.some((f) => f.photo === SAMPLE_FACTS.lowRes[0]))?.pages[0] ?? 1

/** Finish's check rows for the book (Designer spec rd-demo 4.5, rd-demo-book 4.8): the pages and the empty frames
 *  counted from the book (`N empty frame(s) on page P`, gone at 0); the ppi row is the sample book's (`1 photo under
 *  150 ppi`, its `Show` opens pages 107–108). No overflow row: the book at rest has no text that overflows. */
export function checkOf(open: Pick<OpenBook, "spreads" | "pages">): readonly CheckRow[] {
  const empty = emptyFrames(open)
  const pages = [...new Set(empty.map((e) => e.page))]
  const n = empty.length
  const frames = `${String(n)} empty ${n === 1 ? "frame" : "frames"}`
  const rows: CheckRow[] = [
    { kind: "fine", text: `${String(open.pages)} pages, within Generic's 20–120` },
    {
      kind: "look",
      text: `${String(LOW_RES)} ${LOW_RES === 1 ? "photo" : "photos"} under 150 ppi`,
      shows: `spread:${LOW_RES_PAGE}`,
    },
  ]
  const [first] = pages
  if (first !== undefined)
    rows.push(
      pages.length === 1
        ? { kind: "look", text: `${frames} on page ${String(first)}`, shows: `spread:${first}` as const }
        : { kind: "look", text: `${frames} on pages ${pages.join(", ")}`, shows: `book:${first}` as const },
    )
  return rows
}

/** The book's three facts under its cover (Finish's `BookSide`): size, pages, print shop. */
export function factsOf(open: Pick<OpenBook, "size" | "pages" | "shop">): readonly [string, string, string] {
  return [open.size, pagesWord(open.pages), open.shop]
}

/** The title of a book made from a folder another book already took (Designer decision, spec 4.5): the title when
 *  it is free, else `Thailand, summer 2026 (2)`, then `(3)`. */
export function secondTitle(title: string, taken: readonly string[]): string {
  if (!taken.includes(title)) return title
  let n = 2
  while (taken.includes(`${title} (${String(n)})`)) n += 1
  return `${title} (${String(n)})`
}

/** The page size as the size button reads it: `21 × 28 cm`. */
const sizeOf = (tile: Pick<StartBook, "page">) => `${String(tile.page.w)} × ${String(tile.page.h)} cm`

/** The shelf's hero: the series of the sample book (`my`, and `my-2`, … made again from its folder). */
function heroBook(): Book {
  const book = sets.hero()[0]
  if (!book) throw new Error("the shelf's sample library has no hero")
  return book
}

/** The series a tile's book is made from: its own slug, a duplicate's (`ruby-the-spaniel~9`) its original's, the
 *  sample book's and a book made from its folder the hero's. */
function seriesOf(slug: string): string {
  const own = slug.replace(/~\d+$/, "")
  return /^my(-\d+)?$/.test(own) ? heroBook().slug : own
}

/** The shelf's planned book of a series (rd-shelf's sample library: the eight, and the hero for the sample book). */
function shelfBookOf(slug: string): Book {
  const series = seriesOf(slug)
  return sets.eight().find((b) => b.slug === series) ?? heroBook()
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
 *  colour, photograph). The sample book's tile (and a book made from its folder) is the sample book. A series book
 *  has no master on any spread (master A is the sample book's). */
export function bookOfSeries(tile: StartBook): OpenBook {
  const base = sampleOpen()
  const size = sizeOf(tile)
  if (seriesOf(tile.slug) === heroBook().slug) return { ...base, slug: tile.slug, title: tile.title, size }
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
  if (slug === "my") return heroBook().slug
  return slug.replace("~", "-")
}

/** The open book as the published site shows it (Designer spec rd-demo 4.1, rd-demo-1 4.6, X11): its series'
 *  book on the shelf with the session's title, size, cover colour and pages, every spread the paper the editor
 *  draws (`paperOf` on the spread's master) as it prints (`siteSpreadOf`): its frames and photographs, Design's
 *  layers, text frames and the master's items. A spread with no master item keeps the engine's own folios. */
export function siteBookOf(open: OpenBook): Book {
  const base = shelfBookOf(open.slug)
  const sample = paperBookOf(open)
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
  // The sample book wears its own cover photograph (91, the lotus) and its own line, not the shelf hero's (Oahu).
  const shot = photosById[open.cover.photo.id]
  const coverId = shot ? open.cover.photo.id : base.cover.photoId
  if (shot && !photos[coverId]) photos[coverId] = { ratio: shot.ratio, focus: { ...shot.focus }, span: shot.gutterSafe }
  return {
    ...base,
    slug: siteSlug(open.slug),
    title: open.title,
    note: seriesOf(open.slug) === OAHU ? COVER_DESIGN.back : base.note,
    format,
    page: { ...FORMATS[format] },
    photos,
    spreads,
    pageCount: open.pages,
    color: open.cover.colour,
    cover: {
      ...base.cover,
      photoId: coverId,
      onPhoto: shot ? open.cover.photo.onPhoto : base.cover.onPhoto,
      title: open.title,
      color: open.cover.colour,
    },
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
