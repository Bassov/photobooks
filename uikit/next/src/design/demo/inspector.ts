import type { Photo } from "../../book/demo/book"
import { SAMPLE_PHOTOS } from "../../frame/demo/sampleBook"
import { KEEP_MM } from "./limits"
import { type DesignFrame, SPREAD_MM } from "./spreads"

/* What the inspector shows of a frame (Designer spec rd-design 3 and 4.7; Studio `_insp.js`, `_design.js`
   `frameSec`, `photoSec`, `mmOf`). Pure: the demo keeps the state, these say what it reads and what a typed number
   does. Sample data. */

/** The four numbers of the Frame section. */
export type FrameKey = "x" | "y" | "w" | "h"

/** Millimetres with one decimal, as the fields hold them. */
const tenth = (v: number) => Math.round(v * 10) / 10

/** Whether the frame stands on the right page (its left edge past the spine, Studio `rect.x >= 0.5`). */
export const onRightPage = (f: DesignFrame) => f.x >= 0.5

/** Where X is measured from: the left edge of the frame's own page, in mm of the spread. */
const pageLeft = (f: DesignFrame) => (onRightPage(f) ? SPREAD_MM.w / 2 : 0)

/** The frame in millimetres, X on its own page (`mmOf`): the hero on page 7 reads 100, 18, 159, 84.5. */
export function frameMm(f: DesignFrame): Record<FrameKey, number> {
  return {
    x: tenth(f.x * SPREAD_MM.w - pageLeft(f)),
    y: tenth(f.y * SPREAD_MM.h),
    w: tenth(f.w * SPREAD_MM.w),
    h: tenth(f.h * SPREAD_MM.h),
  }
}

/** A field's range as the field reads it (spec 4.7, clamped on leaving): X and Y keep 5 mm of the frame on the
 *  spread; W and H run from 5 mm to the spread's size. */
export function rangeOf(f: DesignFrame, key: FrameKey): { min: number; max: number } {
  const w = f.w * SPREAD_MM.w
  const h = f.h * SPREAD_MM.h
  switch (key) {
    case "x":
      return { min: tenth(KEEP_MM - w - pageLeft(f)), max: tenth(SPREAD_MM.w - KEEP_MM - pageLeft(f)) }
    case "y":
      return { min: tenth(KEEP_MM - h), max: SPREAD_MM.h - KEEP_MM }
    case "w":
      return { min: KEEP_MM, max: SPREAD_MM.w }
    case "h":
      return { min: KEEP_MM, max: SPREAD_MM.h }
  }
}

/** The frame after a typed number (already in its range): X and Y move it, W and H size it from its top left. */
export function withMm(f: DesignFrame, key: FrameKey, mm: number): DesignFrame {
  const { min, max } = rangeOf(f, key)
  const v = Math.min(max, Math.max(min, mm))
  switch (key) {
    case "x":
      return { ...f, x: (v + pageLeft(f)) / SPREAD_MM.w }
    case "y":
      return { ...f, y: v / SPREAD_MM.h }
    case "w":
      return { ...f, w: v / SPREAD_MM.w }
    case "h":
      return { ...f, h: v / SPREAD_MM.h }
  }
}

/** The header's second line: the frame's page of the spread's two (`Page 7`). */
export function pageWord(pages: string, f: DesignFrame): string {
  const [left = pages, right = left] = pages.split("–")
  return `Page ${onRightPage(f) ? right : left}`
}

/** The rows of a text frame's `From photo` (Designer spec rd-design 4.6; D17): the spread's photo frames in reading
 *  order (the left page first, then top to bottom, then left to right), `Photo on page 7`, the next on the same page
 *  `Photo 2 on page 7`. */
export function fromPhotos(pages: string, frames: readonly DesignFrame[]): { id: string; label: string }[] {
  const byPage = (f: DesignFrame) => (onRightPage(f) ? 1 : 0)
  const photos = frames
    .filter((f) => f.kind === "photo")
    .sort((a, b) => byPage(a) - byPage(b) || (Math.abs(a.y - b.y) > 0.01 ? a.y - b.y : a.x - b.x))
  const seen = new Map<string, number>()
  return photos.map((f) => {
    const page = pageWord(pages, f).slice("Page ".length)
    const n = (seen.get(page) ?? 0) + 1
    seen.set(page, n)
    return { id: f.id, label: n === 1 ? `Photo on page ${page}` : `Photo ${String(n)} on page ${page}` }
  })
}

/** A photograph's file as the inspector names it: its name, its pixels. The hero is the Studio's `IMG_4821.jpg`
 *  (`05`); the others take the tray's name. The sample files are 2200 px on their long side (shots CREDITS). */
export interface PhotoFile {
  name: string
  w: number
  h: number
}

const LONG_SIDE = 2200
const NAMES: Readonly<Record<string, string>> = { "salt-water/07": "IMG_4821.jpg" }

export function photoFile(photo: Photo): PhotoFile {
  const nn = photo.id.replace("salt-water/", "")
  const tray = SAMPLE_PHOTOS.find((p) => p.id === nn)
  const ratio = tray?.ratio ?? 1.5
  const name = NAMES[photo.id] ?? tray?.file ?? `${nn}.jpg`
  return ratio >= 1
    ? { name, w: LONG_SIDE, h: Math.round(LONG_SIDE / ratio) }
    : { name, w: Math.round(LONG_SIDE * ratio), h: LONG_SIDE }
}

/** Pixels per inch at the frame's printed width (`photoSec`): 2200 px across 159 mm is 351 ppi. */
export const ppiOf = (file: PhotoFile, widthMm: number) => Math.round(file.w / (widthMm / 25.4))

/** The print shop's "Warn under" (rd-settings `settings/demo/shops.ts`, the Generic shop's 150 ppi):
 *  a photo printed under it is a small file (hand-off 4.7, `38`). */
export const WARN_UNDER = 150

/** The Photo section's state (spec 3 row PhotoSection). */
export type PhotoState = "photo" | "low" | "missing" | "empty"

/** What the Photo section shows for a frame's photo at its printed ppi: none, missing, low or plain. */
export function photoState(photo: Photo | undefined, ppi: number): PhotoState {
  if (!photo) return "empty"
  if (photo.missing) return "missing"
  return ppi < WARN_UNDER ? "low" : "photo"
}

/** The small file of `38`: the hero's picture at 760 × 507 px, 121 ppi across its 159 mm. */
export const SMALL_FILE = { w: 760, h: 507 } as const

/** Adjust's three sliders (hand-off 4.7), −100 to +100, 0 in the middle. */
export const ADJUST = ["Brightness", "Contrast", "Saturation"] as const
export type Adjust = Record<(typeof ADJUST)[number], number>
export const NO_ADJUST: Adjust = { Brightness: 0, Contrast: 0, Saturation: 0 }

/** A scenario's start for the selected frame's photo (IN04–IN06): a small file, the file gone from the folder,
 *  Adjust opened with its three numbers. */
export interface PhotoStart {
  small?: boolean
  missing?: boolean
  adjust?: Adjust
}

/** The frames from the back to the front (Studio: the hero `layer 2 of 6`, the empty frame 5, the text 6). */
export const LAYERS_7_8: readonly string[] = ["tall", "hero", "s1", "s2", "hand-1", "text"]

/** The four order commands (Studio `orderBtns`). */
export type OrderMove = "front" | "forward" | "backward" | "back"

/** The stack after an order command on one frame. */
export function reorder(layers: readonly string[], id: string, move: OrderMove): string[] {
  const rest = layers.filter((l) => l !== id)
  const at = layers.indexOf(id)
  if (at < 0) return [...layers]
  const to =
    move === "front" ? rest.length : move === "back" ? 0 : move === "forward" ? Math.min(rest.length, at + 1) : Math.max(0, at - 1)
  return [...rest.slice(0, to), id, ...rest.slice(to)]
}

/** `layer n of m`, counted from the back (spec 4.7). */
export function layerWord(layers: readonly string[], id: string): string {
  return `layer ${String(layers.indexOf(id) + 1)} of ${String(layers.length)}`
}

/* Several frames (D13; hand-off 4.3, `08`, `08c`). The order commands move the selection as one, Align and
   Distribute move the frames that are not locked; a locked frame stays where it is (ordinary behaviour, PROGRAM
   D10.11: the selection's own box is the reference, the outermost frames hold their places when distributed). */

/** The stack after an order command on several frames: to the front or the back as one block in their own order;
 *  forward and backward each past the next frame that is not selected. */
export function reorderMany(layers: readonly string[], ids: readonly string[], move: OrderMove): string[] {
  const picked = layers.filter((l) => ids.includes(l))
  const rest = layers.filter((l) => !ids.includes(l))
  if (move === "front") return [...rest, ...picked]
  if (move === "back") return [...picked, ...rest]
  // backward is forward on the stack read from the front
  const up = move === "forward"
  const next = up ? [...layers] : [...layers].reverse()
  for (let i = next.length - 2; i >= 0; i--) {
    const a = next[i]
    const b = next[i + 1]
    if (a !== undefined && b !== undefined && ids.includes(a) && !ids.includes(b)) {
      next[i] = b
      next[i + 1] = a
    }
  }
  return up ? next : next.reverse()
}

/** Whether the selection already stands at the front (`top`) or the back of the stack. */
export function atEnd(layers: readonly string[], ids: readonly string[], top: boolean): boolean {
  const n = ids.filter((id) => layers.includes(id)).length
  const end = top ? layers.slice(layers.length - n) : layers.slice(0, n)
  return n > 0 && end.every((l) => ids.includes(l))
}

/** `layers 3–5 of 6` for frames side by side in the stack, `layers 2, 4 of 6` otherwise (counted from the back). */
export function layersWord(layers: readonly string[], ids: readonly string[]): string {
  const at = ids
    .map((id) => layers.indexOf(id) + 1)
    .filter((n) => n > 0)
    .sort((a, b) => a - b)
  const first = at[0] ?? 0
  const last = at.at(-1) ?? 0
  const run = last - first + 1 === at.length && at.length > 1
  const which = run ? `${String(first)}–${String(last)}` : at.map(String).join(", ")
  return `layers ${which} of ${String(layers.length)}`
}

/** `1 of 3 locked`: shown beside the switch when some but not all of the selection is locked. */
export function lockedWord(ids: readonly string[], locked: ReadonlySet<string>): string | null {
  const n = ids.filter((id) => locked.has(id)).length
  return n > 0 && n < ids.length ? `${String(n)} of ${String(ids.length)} locked` : null
}

/** The six Align commands (Studio `severalSecs`). */
export type AlignMove = "left" | "centre" | "right" | "top" | "middle" | "bottom"

/** The frames after Align: each frame of the selection that is not locked goes to the selection's edge or middle. */
export function aligned(
  frames: readonly DesignFrame[],
  ids: readonly string[],
  locked: ReadonlySet<string>,
  move: AlignMove,
): DesignFrame[] {
  const sel = frames.filter((f) => ids.includes(f.id))
  if (sel.length < 2) return [...frames]
  const x0 = Math.min(...sel.map((f) => f.x))
  const x1 = Math.max(...sel.map((f) => f.x + f.w))
  const y0 = Math.min(...sel.map((f) => f.y))
  const y1 = Math.max(...sel.map((f) => f.y + f.h))
  const place = (f: DesignFrame): DesignFrame => {
    switch (move) {
      case "left":
        return { ...f, x: x0 }
      case "centre":
        return { ...f, x: (x0 + x1 - f.w) / 2 }
      case "right":
        return { ...f, x: x1 - f.w }
      case "top":
        return { ...f, y: y0 }
      case "middle":
        return { ...f, y: (y0 + y1 - f.h) / 2 }
      case "bottom":
        return { ...f, y: y1 - f.h }
    }
  }
  return frames.map((f) => (ids.includes(f.id) && !locked.has(f.id) ? place(f) : f))
}

/** The frames after Distribute (`across` horizontally): the outermost frames of the selection hold their places,
 *  the ones between take equal gaps; a locked frame between them stays where it is. Three frames at least. */
export function distributed(
  frames: readonly DesignFrame[],
  ids: readonly string[],
  locked: ReadonlySet<string>,
  across: boolean,
): DesignFrame[] {
  const at = (f: DesignFrame) => (across ? f.x : f.y)
  const size = (f: DesignFrame) => (across ? f.w : f.h)
  const sel = frames.filter((f) => ids.includes(f.id)).sort((a, b) => at(a) - at(b))
  const first = sel[0]
  const last = sel.at(-1)
  if (sel.length < 3 || !first || !last) return [...frames]
  const span = at(last) + size(last) - at(first)
  const gap = (span - sel.reduce((s, f) => s + size(f), 0)) / (sel.length - 1)
  const to = new Map<string, number>()
  let edge = at(first)
  for (const f of sel) {
    to.set(f.id, edge)
    edge += size(f) + gap
  }
  return frames.map((f) => {
    const v = to.get(f.id)
    if (v === undefined || locked.has(f.id) || f === first || f === last) return f
    return across ? { ...f, x: v } : { ...f, y: v }
  })
}

/** An adjustment's number with its sign: `+12`, `0`, `−8` (U+2212). */
export const signed = (v: number) => (v > 0 ? `+${String(v)}` : v < 0 ? `−${String(-v)}` : "0")
