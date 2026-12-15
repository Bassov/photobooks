import { FOCUS, SPREADS, TITLE } from "../../sample/book"
import type { Photo, SampleBook, Spread } from "./book"
import { clearOf, type Frame, type Layout } from "./layouts"

/** How a photo sits in its frame: the shape of `SpreadPaper`'s `Crop`, spelled out here because this module is
 *  read by the root build, which does not compile the `.tsx` that declares it. */
export interface Crop {
  zoom: number
  x: number
  y: number
  turn: number
  focus?: { x: number; y: number }
  straighten?: number
  flipH?: boolean
  flipV?: boolean
  adjust?: { Brightness: number; Contrast: number; Saturation: number }
}

/* One paper (Designer spec rd-demo-1 2; hand-off rd-demo-1 4.1): what a spread's paper holds wherever it is drawn
   outside Design (the whole book's cell, the spread in Arrange). From the bottom: the master's items (running heads,
   page numbers), then the layers Design set: photo frames by their place in the layout, text frames among them.
   Every box is a fraction of the spread. Sample data. Kept free of the design and masters modules' values (they
   import this one), so the master of a spread is given by its caller. */

/** The spread in millimetres (two 280 × 210 mm pages). */
const MM = { w: 560, h: 210 } as const

/** A frame style's three numbers in mm: the mat, the line (the product's Stroke), the corners (Corner radius).
 *  Re-exported by `design/demo/limits.ts`. */
export interface StyleLook {
  mat: number
  line: number
  corners: number
}

/** The mat's and the line's colours (the product's `frameLook.ts`: White mat `#ffffff`, Hairline `#1c1b1a`). */
export const MAT_COLOR = "#ffffff"
export const LINE_COLOR = "#1c1b1a"

/** The built-in styles and the sample book's own one, by their keys (kit.js `LOOKS`; Design's `BUILT_IN_STYLES`,
 *  `SAMPLE_OWN`). */
export const LOOKS = {
  "white-mat": { mat: 3, line: 0, corners: 0 },
  hairline: { mat: 0, line: 0.3, corners: 0 },
  "soft-corners": { mat: 0, line: 0, corners: 4 },
  "own-1": { mat: 6, line: 0.5, corners: 0 },
} as const satisfies Record<string, StyleLook>

/** Something the master adds to a spread (kit.js `masterInto`): the anchor is the left edge (the right one with
 *  `side: "r"`) and the item's middle line. The sample's master A has page numbers only (no running head, Designer
 *  Spec rd-demo-book 4); `head` stays for a master that adds one. */
export interface PaperItem {
  id: string
  kind: "head" | "number"
  x: number
  y: number
  side: "l" | "r"
  text: string
}

/** A layer of the paper: a photo frame (`slot`: its place in `spread.layout.frames` and `spread.photos`; `box` only
 *  when Design moved or sized it; `angle` its turn in degrees about its middle; `look` its style's numbers, `styleKey`
 *  the style's key; `crop` what Design gave its photo: pan, zoom, Straighten, turn, flips, Adjust) or a text frame. */
export type PaperLayer =
  | { kind: "frame"; slot: number; box?: Frame; angle?: number; look?: StyleLook; styleKey?: string; crop?: Crop }
  | {
      kind: "text"
      id: string
      box: Frame
      lines: readonly string[]
      textStyle: "title" | "body" | "caption"
      angle?: number
    }

/** What Design made on a spread: its layers, bottom to top, and the master's items as the spread changed them
 *  (moved, hidden); none given: the master's own. */
export interface Made {
  layers: readonly PaperLayer[]
  items?: readonly PaperItem[]
}

/** A spread's paper, resolved: the items and the layers in drawing order; `photos` the spread's, by slot (`null`:
 *  the frame is empty). */
export interface Paper {
  items: readonly PaperItem[]
  layers: readonly PaperLayer[]
  photos: readonly (Photo | null)[]
  /** The paper's colour (`Spread.ground`); none: the kit's paper. */
  ground?: string
}

/** The text a running head says (the book's title), for a master that adds one; the sample's master A has none. */
export const HEAD: string = TITLE

/** A master's running heads (kit.js `masterInto`), for an R2 scenario that adds them to master A: `HEAD` at 0.52 of
 *  the top margin, 18 mm in from the paper's edges; `headX` given, the left one stands there instead. */
export function headItems(headX: number | null): PaperItem[] {
  const mx = 18 / MM.w
  const yT = (18 / MM.h) * 0.52
  return [
    { id: "head-l", kind: "head", x: headX ?? mx, y: yT, side: "l", text: HEAD },
    { id: "head-r", kind: "head", x: 1 - mx, y: yT, side: "r", text: HEAD },
  ]
}

/** A page number the spread hides: its odd page's (`left`) or its even page's (`right`). */
export type HiddenNumber = "left" | "right"

/** The master's items on spread `index` (kit.js `masterInto`): master A's page numbers at 0.52 of the bottom
 *  margin, 18 mm in from the paper's edges; no running head (Designer Spec rd-demo-book 4). The numbers `hidden`
 *  names (none when `null`) are left out. */
export function masterItems(index: number, hidden: readonly HiddenNumber[] | null): PaperItem[] {
  const mx = 18 / MM.w
  const yB = 1 - (18 / MM.h) * 0.52
  const items: PaperItem[] = [
    { id: "number-l", kind: "number", x: mx, y: yB, side: "l", text: String(index * 2 + 1) },
    { id: "number-r", kind: "number", x: 1 - mx, y: yB, side: "r", text: String(index * 2 + 2) },
  ]
  return items.filter((i) => !hidden?.includes(i.side === "l" ? "left" : "right"))
}

/** Pages 7–8's Title in the scenarios that add one (kit.js `TEXT_LINES`): two lines fit, the third is not drawn. */
export const TITLE_LINES = ["Rain at night,", "Bangkok, June", "2026"] as const

/** Its box: page 8's columns 1–3, row 1 (301, 18 mm; 118 × 39.75 mm). */
export const TITLE_BOX: Frame = { x: 301 / MM.w, y: 18 / MM.h, w: 118 / MM.w, h: 39.75 / MM.h }

/** Level frame layers for a layout of `n` frames, in its order. */
const levelFrames = (n: number): PaperLayer[] => Array.from({ length: n }, (_, slot) => ({ kind: "frame", slot }))

/** Pages 7–8 with a Title added on page 8 over its frames (the scenarios that start from a text on a picture
 *  spread, Designer Spec rd-demo-book 4 R2): the two frames in the layout's order, the Title over them; the number
 *  `8` hidden under it. */
const ITEMS_7_8 = masterItems(3, ["right"])
export const MADE_7_8: Made = {
  layers: [
    ...levelFrames(2),
    { kind: "text", id: "text", box: TITLE_BOX, lines: TITLE_LINES, textStyle: "title" },
  ],
  items: ITEMS_7_8,
}

/** The Body frame of `MADE_SAMPLE` (`_paper.js` `BODY`): page 7's columns 1–2, rows 3–4 (18, 107.5 mm; 77 × 84.5 mm). */
export const BODY_BOX: Frame = { x: 18 / MM.w, y: 107.5 / MM.h, w: 77 / MM.w, h: 84.5 / MM.h }

/** Its text: the Studio's note of pages 7–8 (`book.json`; Designer Spec rd-demo-book 4: sample words are the
 *  spread's note). */
export const NOTES: string = SPREADS[FOCUS]?.note ?? ""

/** The turn of `MADE_SAMPLE`'s small photo (`_paper.js` `TURN`), degrees. */
export const TURN = 4

/** Pages 7–8 after a visit to Design (hand-off rd-demo-1 6, `_paper.js` `made`), on this book's two frames: 05
 *  (slot 0) in Hairline, 06 (slot 1) in the book's own `Wide mat, thin line` turned 4°, a Body frame on page 7.
 *  Bottom to top: 05, 06, Title, Body; the items as `MADE_7_8`'s. */
export const MADE_SAMPLE: Made = {
  layers: [
    { kind: "frame", slot: 0, look: LOOKS.hairline, styleKey: "hairline" },
    { kind: "frame", slot: 1, look: LOOKS["own-1"], styleKey: "own-1", angle: TURN },
    { kind: "text", id: "text", box: TITLE_BOX, lines: TITLE_LINES, textStyle: "title" },
    { kind: "text", id: "body", box: BODY_BOX, lines: [NOTES], textStyle: "body" },
  ],
  items: ITEMS_7_8,
}

/** `made` on a new layout of `n` frames (Shuffle, a layout; hand-off rd-demo-1 7, the nearest): its text layers and
 *  items stay, the frame layers are made anew from the layout, level and unstyled, under the text. */
export function relaid(made: Made, n: number): Made {
  const texts = made.layers.filter((l) => l.kind === "text")
  return { ...made, layers: [...levelFrames(n), ...texts] }
}

/** `layout` on a spread with `made`: its frames cut clear of `made`'s text frames (`clearOf`); the same layout
 *  when it has none or none runs under them. */
export function clearOfText(layout: Layout, made: Made | undefined): Layout {
  const texts = made ? made.layers.flatMap((l) => (l.kind === "text" ? [l.box] : [])) : []
  return texts.length ? clearOf(layout, texts) : layout
}

/** Whether `made`'s frame layers are the layout's `n` frames, each once. */
function fits(made: Made, n: number): boolean {
  const slots = made.layers.flatMap((l) => (l.kind === "frame" ? [l.slot] : []))
  return slots.length === n && new Set(slots).size === n && slots.every((s) => s >= 0 && s < n)
}

/** A page number's text at the spread's place in the book (it follows the spread when it moves); one page earlier
 *  in a book with a single first page (`ends: "single"`). */
const numbered = (item: PaperItem, index: number, earlier: number): PaperItem =>
  item.kind === "number" ? { ...item, text: String(index * 2 + (item.side === "l" ? 1 : 2) - earlier) } : item

/** The paper of spread `index` of `book` on master `master` (`A` draws its heads and numbers; any other, or none,
 *  draws no item; a master the book's `masterList` has with its page numbers off draws no number). Without `made`:
 *  one level frame a layout frame, in order, and the master's own items. A `made` whose frames are not the
 *  layout's (the layout changed under it) keeps its text and items over level frames. */
export function paperOf(book: SampleBook, index: number, master: string | null): Paper {
  const spread: Spread | undefined = book.spreads[index]
  if (!spread) return { items: [], layers: [], photos: [] }
  const n = spread.layout.frames.length
  const made = spread.made
  const layers = !made ? levelFrames(n) : fits(made, n) ? made.layers : relaid(made, n).layers
  const numbers = book.masterList?.find((m) => m.letter === master)?.numbers !== false
  const items =
    master !== "A"
      ? []
      : (made?.items ?? masterItems(index, null))
          .filter((i) => numbers || i.kind !== "number")
          .map((i) => numbered(i, index, book.ends === "single" ? 1 : 0))
  return { items, layers, photos: spread.photos, ...(spread.ground ? { ground: spread.ground } : {}) }
}

/** The crop of each frame of `spread` by slot, as Design left them on its paper (rd-demo-1 4.7: the paper carries
 *  frames with their crop), for `SpreadPaper`'s and Arrange's `crops`; none when no frame holds one (a slot without
 *  one: as placed, `SpreadPaper`'s `NO_CROP`, kept here as a value to keep this module free of its imports). */
export function cropsOf(spread: Spread | undefined): readonly Crop[] | undefined {
  const made = spread?.made
  if (!made || !fits(made, spread.layout.frames.length)) return undefined
  const crops: Crop[] = spread.layout.frames.map(() => ({ zoom: 100, x: 0, y: 0, turn: 0 }))
  let any = false
  for (const l of made.layers)
    if (l.kind === "frame" && l.crop) {
      crops[l.slot] = l.crop
      any = true
    }
  return any ? crops : undefined
}

/** The master of spread `index` as the book keeps it (`masters`); `fallback` (the sample's) when the book keeps
 *  none or the spread is past their end. */
export function masterAt(book: SampleBook, index: number, fallback: string | null): string | null {
  const of = book.masters
  return of && index < of.length ? (of[index] ?? null) : fallback
}

/** The paper as it prints (Preview, the site; kit.js `asPrinted`): what only the editor shows is taken off. A frame
 *  with no photo goes, and (Designer decision) one whose file is missing; a text frame with no lines goes. */
export function printed(paper: Paper): Paper {
  const kept = (layer: PaperLayer) => {
    if (layer.kind === "text") return layer.lines.some((l) => l !== "")
    const photo = paper.photos[layer.slot]
    return photo != null && photo.missing !== true
  }
  return { ...paper, layers: paper.layers.filter(kept) }
}
