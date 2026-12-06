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

/** An adjustment's number with its sign: `+12`, `0`, `−8` (U+2212). */
export const signed = (v: number) => (v > 0 ? `+${String(v)}` : v < 0 ? `−${String(-v)}` : "0")
