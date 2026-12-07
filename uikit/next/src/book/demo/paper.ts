import type { StyleLook } from "../../design/demo/limits"
import type { SampleBook, Spread } from "./book"
import type { Frame } from "./layouts"

/* One paper (Designer spec rd-demo-1 2; hand-off rd-demo-1 4.1): what a spread's paper holds wherever it is drawn
   outside Design (the whole book's cell, the spread in Arrange). From the bottom: the master's items (running heads,
   page numbers), then the layers Design set: photo frames by their place in the layout, text frames among them.
   Every box is a fraction of the spread. Sample data. Kept free of the design and masters modules' values (they
   import this one), so the master of a spread is given by its caller. */

/** The spread in millimetres (two 280 × 210 mm pages). */
const MM = { w: 560, h: 210 } as const

/** The running head of master A (kit.js `HEAD`). */
export const HEAD = "Oahu, February 2026"

/** Something the master adds to a spread (kit.js `masterInto`): the anchor is the left edge (the right one with
 *  `side: "r"`) and the item's middle line. */
export interface PaperItem {
  id: string
  kind: "head" | "number"
  x: number
  y: number
  side: "l" | "r"
  text: string
}

/** A layer of the paper: a photo frame (`slot`: its place in `spread.layout.frames` and `spread.photos`; `box` only
 *  when Design moved or sized it) or a text frame. Style and turn are drawn from rd-paper-styles-turn on. */
export type PaperLayer =
  | { kind: "frame"; slot: number; box?: Frame; angle?: number; look?: StyleLook; styleKey?: string }
  | {
      kind: "text"
      id: string
      box: Frame
      lines: readonly string[]
      textStyle: "title" | "body"
      angle?: number
    }

/** What Design made on a spread: its layers, bottom to top, and the master's items as the spread changed them
 *  (moved, hidden); none given: the master's own. */
export interface Made {
  layers: readonly PaperLayer[]
  items?: readonly PaperItem[]
}

/** A spread's paper, resolved: the items and the layers in drawing order. */
export interface Paper {
  items: readonly PaperItem[]
  layers: readonly PaperLayer[]
}

/** The master's items on spread `index` (kit.js `masterInto`): heads at 0.52 of the top margin, numbers at 0.52 of
 *  the bottom one, 18 mm in from the paper's edges. `headX` given (pages 7–8: column 3), the left head stands there
 *  and the right page number is hidden. */
export function masterItems(index: number, headX: number | null): PaperItem[] {
  const mx = 18 / MM.w
  const my = 18 / MM.h
  const yT = my * 0.52
  const yB = 1 - my * 0.52
  const items: PaperItem[] = [
    { id: "head-l", kind: "head", x: headX ?? mx, y: yT, side: "l", text: HEAD },
    { id: "head-r", kind: "head", x: 1 - mx, y: yT, side: "r", text: HEAD },
    { id: "number-l", kind: "number", x: mx, y: yB, side: "l", text: String(index * 2 + 1) },
  ]
  if (headX === null)
    items.push({ id: "number-r", kind: "number", x: 1 - mx, y: yB, side: "r", text: String(index * 2 + 2) })
  return items
}

/** Pages 7–8's Title (kit.js `TEXT_LINES`): two lines fit, the third is not drawn. */
export const TITLE_LINES = ["Under the break at", "Waimea. 9 February", "2026"] as const

/** Its box: page 8's columns 1–3, row 1 (301, 18 mm; 118 × 39.75 mm). */
export const TITLE_BOX: Frame = { x: 301 / MM.w, y: 18 / MM.h, w: 118 / MM.w, h: 39.75 / MM.h }

/** Level frame layers for a layout of `n` frames, in its order. */
const levelFrames = (n: number): PaperLayer[] => Array.from({ length: n }, (_, slot) => ({ kind: "frame", slot }))

/** Pages 7–8 as the accepted `02` and `03` draw them: the five frames in the layout's order, the Title over them;
 *  the left head moved to column 3 (100 mm), the right head, the number `7`, no `8`. */
export const MADE_7_8: Made = {
  layers: [
    ...levelFrames(5),
    { kind: "text", id: "text", box: TITLE_BOX, lines: TITLE_LINES, textStyle: "title" },
  ],
  items: masterItems(3, 100 / MM.w),
}

/** `made` on a new layout of `n` frames (Shuffle, a layout; hand-off rd-demo-1 7, the nearest): its text layers and
 *  items stay, the frame layers are made anew from the layout, level and unstyled, under the text. */
export function relaid(made: Made, n: number): Made {
  const texts = made.layers.filter((l) => l.kind === "text")
  return { ...made, layers: [...levelFrames(n), ...texts] }
}

/** Whether `made`'s frame layers are the layout's `n` frames, each once. */
function fits(made: Made, n: number): boolean {
  const slots = made.layers.flatMap((l) => (l.kind === "frame" ? [l.slot] : []))
  return slots.length === n && new Set(slots).size === n && slots.every((s) => s >= 0 && s < n)
}

/** A page number's text at the spread's place in the book (it follows the spread when it moves). */
const numbered = (item: PaperItem, index: number): PaperItem =>
  item.kind === "number" ? { ...item, text: String(index * 2 + (item.side === "l" ? 1 : 2)) } : item

/** The paper of spread `index` of `book` on master `master` (`A` draws its heads and numbers; any other, or none,
 *  draws no item). Without `made`: one level frame a layout frame, in order, and the master's own items. A `made`
 *  whose frames are not the layout's (the layout changed under it) keeps its text and items over level frames. */
export function paperOf(book: SampleBook, index: number, master: string | null): Paper {
  const spread: Spread | undefined = book.spreads[index]
  if (!spread) return { items: [], layers: [] }
  const n = spread.layout.frames.length
  const made = spread.made
  const layers = !made ? levelFrames(n) : fits(made, n) ? made.layers : relaid(made, n).layers
  const items = master !== "A" ? [] : (made?.items ?? masterItems(index, null)).map((i) => numbered(i, index))
  return { items, layers }
}
