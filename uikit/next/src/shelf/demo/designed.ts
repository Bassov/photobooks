import { BOOK, FOCUS, type SampleBook } from "../../book/demo/book"
import type { Frame } from "../../book/demo/layouts"
import { MADE_SAMPLE, paperOf, type Paper, printed } from "../../book/demo/paper"
import type { Book, Page, Slot, Spread, SpreadText } from "../site/engine"

/* A spread made in Design, on the site (Designer spec rd-demo-1 4.6; hand-off rd-demo-1 6, accepted `57b`): the
   kit's paper (`book/demo/paper.ts`) as the site's engine draws it. Sample data. rd-demo X11 wires every spread of
   the edited book through `siteSpreadOf`; until then the hero carries the sample's pages 7–8. */

/** Which page a frame stands on: left, right, or across the fold. */
const pageOf = (b: Frame): Page => (b.x + b.w <= 0.5 ? "L" : b.x >= 0.5 ? "R" : "both")

/** A frame touching the paper's edge bleeds (the engine's `fill`), any other sits inside the margins (`fit`). */
const modeOf = (b: Frame): Slot["mode"] => (b.x <= 0 || b.y <= 0 || b.x + b.w >= 1 || b.y + b.h >= 1 ? "fill" : "fit")

/** `paper` as it prints, as the engine's spread: its frames (by the layout's `frames`, or the box Design gave) in
 *  layer order, each with its photo (the sample's ids are the engine's: `salt-water/07`), turn and style; its text
 *  frames among them by `under`; the master's items. `base` (the engine's spread it stands for) keeps its id, layout,
 *  label and class; its caption, a photo's, goes. */
export function siteSpreadOf(paper: Paper, base: Spread, frames: readonly Frame[]): Spread {
  const kept = printed(paper)
  const slots: Slot[] = []
  const texts: SpreadText[] = []
  for (const layer of kept.layers) {
    if (layer.kind === "text") {
      const { x, y, w, h } = layer.box
      // the engine's text styles are the title and body; a Caption text frame is set as body until the site takes it
      const style = layer.textStyle === "caption" ? "body" : layer.textStyle
      texts.push({ x, y, w, h, lines: [...layer.lines], style, angle: layer.angle, under: slots.length })
      continue
    }
    const photo = kept.photos[layer.slot]
    const box = layer.box ?? frames[layer.slot]
    if (!photo || !box) continue
    slots.push({
      id: `${base.id}.${String(layer.slot)}`,
      x: box.x,
      y: box.y,
      w: box.w,
      h: box.h,
      mode: modeOf(box),
      page: pageOf(box),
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
    caption: null,
    texts,
    items: kept.items.map(({ kind, x, y, side, text }) => ({ kind, x, y, side, text })),
  }
}

/** The sample book with pages 7–8 as Design left them (`MADE_SAMPLE`: Hairline, Soft corners, the own style turned
 *  4°, the Title and Body). */
const MADE_BOOK: SampleBook = {
  ...BOOK,
  spreads: BOOK.spreads.map((s, i) => (i === FOCUS ? { ...s, made: MADE_SAMPLE } : s)),
}

/** `book` with the sample's designed pages 7–8 at its own pages 7–8 (spread 3, the reader's view 4), on master A. */
export function designedHero(book: Book): Book {
  const frames = MADE_BOOK.spreads[FOCUS].layout.frames
  const paper = paperOf(MADE_BOOK, FOCUS, "A")
  return { ...book, spreads: book.spreads.map((sp, i) => (i === FOCUS ? siteSpreadOf(paper, sp, frames) : sp)) }
}
