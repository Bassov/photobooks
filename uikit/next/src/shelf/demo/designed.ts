import { BOOK, bookPhotoId, FOCUS, type SampleBook } from "../../book/demo/book"
import type { Frame } from "../../book/demo/layouts"
import { MADE_SAMPLE, paperOf, type Paper, printed } from "../../book/demo/paper"
import { COVER_DESIGN, FOLDER, PAGES, SPREADS, TITLE } from "../../sample/book"
import { PHOTOS, TRAY } from "../../sample/thailand.data"
import { type Book, FORMATS, inkOn, type Page, type Slot, type Spread, type SpreadText, stampOn } from "../site/engine"

/* The sample book on the site (Designer Spec rd-demo-book 1.3, 4 `Site`; rd-demo-1 4.6): the kit's paper
   (`book/demo/paper.ts`) as the site's engine draws it, every spread of `Thailand, summer 2026` through
   `siteSpreadOf`, with its ground, captions, text frames and shown page numbers. No engine plan of these
   photographs (hand-off rd-demo-book 7). Sample data. */

/** Which page a frame stands on: left, right, or across the fold. */
const pageOf = (b: Frame): Page => (b.x + b.w <= 0.5 ? "L" : b.x >= 0.5 ? "R" : "both")

/** A frame touching the paper's edge bleeds (the engine's `fill`), any other sits inside the margins (`fit`). */
const modeOf = (b: Frame): Slot["mode"] => (b.x <= 0 || b.y <= 0 || b.x + b.w >= 1 || b.y + b.h >= 1 ? "fill" : "fit")

/** A photo's caption stands 3.6 mm under its frame (`BookCaption`: 0.65cqw), a fraction of the 210 mm spread. */
const CAPTION_GAP = 3.6 / 210

/** `paper` as it prints, as the engine's spread: its frames (by the layout's `frames`, or the box Design gave) in
 *  layer order, each with its photo (the sample's ids are the engine's: `thailand/05`), turn and style; its text
 *  frames among them by `under`; the master's items; the paper's ground. `captions` (the spread's, by slot) give the
 *  caption of the first printed frame that has one, at its left edge under it. `base` (the engine's spread it stands
 *  for) keeps its id, layout, label and class. */
export function siteSpreadOf(paper: Paper, base: Spread, frames: readonly Frame[], captions?: readonly string[]): Spread {
  const kept = printed(paper)
  const slots: Slot[] = []
  const texts: SpreadText[] = []
  let caption: Spread["caption"] = null
  for (const layer of kept.layers) {
    if (layer.kind === "text") {
      const { x, y, w, h } = layer.box
      texts.push({ x, y, w, h, lines: [...layer.lines], style: layer.textStyle, angle: layer.angle, under: slots.length })
      continue
    }
    const photo = kept.photos[layer.slot]
    const box = layer.box ?? frames[layer.slot]
    if (!photo || !box) continue
    const page = pageOf(box)
    const text = captions?.[layer.slot]
    if (!caption && text) caption = { text, page: page === "R" ? "R" : "L", x: box.x, y: box.y + box.h + CAPTION_GAP, w: box.w, under: true }
    slots.push({
      id: `${base.id}.${String(layer.slot)}`,
      x: box.x,
      y: box.y,
      w: box.w,
      h: box.h,
      mode: modeOf(box),
      page,
      photoId: photo.id,
      focus: { ...photo.focus },
      zoom: 1,
      angle: layer.angle,
      look: layer.look ? { ...layer.look } : undefined,
    })
  }
  return {
    ...base,
    photoIds: slots.map((s) => s.photoId),
    slots,
    caption,
    texts,
    items: kept.items.map(({ kind, x, y, side, text }) => ({ kind, x, y, side, text })),
    ...(kept.ground ? { ground: kept.ground } : {}),
  }
}

/** The engine's class of a hand-made spread: a bleed when a frame touches the paper's edge, else by its frames. */
function clsOf(slots: readonly Slot[]): Spread["cls"] {
  if (slots.some((s) => s.mode === "fill")) return "bleed"
  return slots.length > 2 ? "dense" : slots.length === 2 ? "pair" : "airy"
}

/** Spread `i` of `book` as the site draws it, on the sample's own master of that spread. */
function sampleSpread(book: SampleBook, i: number): Spread {
  const s = book.spreads[i]
  const base: Spread = { id: `thailand-s${String(i + 1)}`, layout: s.layout.id, label: `Pages ${s.pages}`, cls: "airy", photoIds: [], slots: [] }
  const drawn = siteSpreadOf(paperOf(book, i, SPREADS[i].master), base, s.layout.frames, s.captions)
  return { ...drawn, cls: clsOf(drawn.slots) }
}

/** `Thailand, summer 2026` on the site (hand-off rd-demo-book 4.8, `72`): its 55 spreads as the kit's paper draws
 *  them, the cover `Photo all over` (the engine's design A) with picture 91, the title white, low left, no scrim;
 *  cover colour `#324249`, book colour `#577380`. */
function siteBookOf(book: SampleBook): Book {
  const cover = bookPhotoId(COVER_DESIGN.photo)
  const spreads = book.spreads.map((_, i) => sampleSpread(book, i))
  return {
    // the slug of the series this book stands in for (the kit's credits find its cover by it) until the series
    // leaves the kit (Designer Spec rd-demo-book 6, B11); its link is its title's, `thailand-summer-2026`
    slug: "salt-water",
    title: TITLE,
    year: 2026,
    note: COVER_DESIGN.back,
    format: "landscape",
    page: { ...FORMATS.landscape },
    seed: 1,
    captions: {},
    // as the library holds them (`books.ts`: the ratio to four places)
    photos: Object.fromEntries(PHOTOS.map((p) => [bookPhotoId(p.id), { ratio: Math.round((p.w / p.h) * 10000) / 10000, focus: { x: 0.5, y: 0.5 }, span: undefined }])),
    spreads,
    nextSpread: spreads.length + 1,
    cover: {
      design: "A",
      photoId: cover,
      title: TITLE,
      year: 2026,
      color: COVER_DESIGN.coverColor,
      ink: stampOn(COVER_DESIGN.coverColor),
      titleAt: "low",
      scrim: false,
      onPhoto: "white",
      onSpine: "white",
      wash: COVER_DESIGN.bookColor,
    },
    color: COVER_DESIGN.bookColor,
    ink: inkOn(COVER_DESIGN.bookColor),
    pageCount: PAGES,
    role: "hero",
    folder: FOLDER,
    spare: TRAY.map(bookPhotoId),
  }
}

/** The sample book at rest: every spread as the data has it. */
export const sampleHero = (): Book => siteBookOf(BOOK)

/** The sample book with pages 7–8 as Design left them (`MADE_SAMPLE`: Hairline, the own style turned 4°, the Title
 *  and Body): the R2 state of the scenarios `A spread made in Design` (Designer Spec rd-demo-book 4). */
export const designedHero = (): Book =>
  siteBookOf({ ...BOOK, spreads: BOOK.spreads.map((s, i) => (i === FOCUS ? { ...s, made: MADE_SAMPLE } : s)) })
