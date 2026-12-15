// Book engine: model, auto-layout, DOM renderers. Port of the Studio's core/engine.js 1–747 and 941–1173 (spec
// rd-shelf 1), line by line, every number unchanged; 748–940 (the editor's operations) are not ported, only the two
// helpers the renderers need (`pct`, `el`). Classes carry the site's prefix `ps-` (spec rd-shelf 2).
// Planning functions are pure and never touch the DOM; renderers create elements when called.

import { paperTypeVars } from "../../book/SpreadPaper/paperTone"
import { arrive } from "./arrive"

/* ───────────────────────── types ───────────────────────── */

export type Format = "landscape" | "square" | "portrait"
export type CoverDesign = "A" | "B" | "C" | "D"
/** 3840 is the sample book's reader zoom (spec rd-demo-book 2). */
export type PhotoSize = 160 | 640 | 1600 | 3840
export type Page = "L" | "R" | "both"
type Cls = "bleed" | "airy" | "pair" | "dense"

export interface Point {
  x: number
  y: number
}
/** A photograph as the engine reads it (a manifest photo, or one dropped into the editor). */
export interface Photo {
  id: string
  ratio: number
  src: Partial<Record<PhotoSize, string>>
  dominant: string
  /** The colour its place holds until the picture arrives (Designer Spec rd-demo-book-1 1); none: `dominant`. */
  tone?: string
  /** A demo's hold (`Site`'s `late`): its files are never asked, its place keeps its colour. */
  late?: boolean
  /** A demo's forced failure (`Site`'s `lost`): its files fail, noted on behalf of this set, which the demo forgets
   *  when it leaves (`arrival.forgetHeld`). */
  failed?: Set<string>
  palette: string[]
  focus: Point
  lum?: number[]
  tex?: number[]
  description?: string
  /** may run across the gutter: true / false when someone has looked, else undefined */
  gutterSafe?: boolean
  /** always shown whole, in a frame of its own shape */
  noCrop?: boolean
}
export type PhotosById = Record<string, Photo>

interface Box {
  x: number
  y: number
  w: number
  h: number
}
interface Rect extends Box {
  mode: "fill" | "fit"
  page?: Page
}
interface Geom {
  pw: number
  ph: number
  k: number
  a: number
  mx: number
  mi: number
  my: number
  gx: number
  gy: number
  box: (side: number) => Box
}
interface Placed {
  rects: Rect[]
  score: number
}
interface Module {
  n: number
  place: (g: Geom, side: number, ratios: number[]) => Placed | null
}
interface Layout {
  key: string
  cls: Cls
  heavy: number
  score: number
  rects: Rect[]
}
export interface Slot extends Box {
  id: string
  mode: "fill" | "fit"
  page: Page | undefined
  photoId: string | null
  focus: Point
  zoom: number
  base?: Box
  /** Its turn in degrees about its middle (a frame turned in Design; Designer spec rd-demo-1 4.6). */
  angle?: number
  /** Its frame style (Design's): the mat, the line and the corners in mm of the 560 mm spread. */
  look?: SlotLook
}
/** A frame style's numbers in mm (the kit's `StyleLook`). */
export interface SlotLook {
  mat: number
  line: number
  corners: number
}
/** A text frame made in Design (Designer spec rd-demo-1 4.6): its box (fractions of the spread), its lines, its
 *  style; `under`: how many of the spread's slots are drawn before it (`slots` stand in layer order). */
export interface SpreadText extends Box {
  lines: string[]
  style: "title" | "body" | "caption"
  angle?: number
  under: number
}
/** Something the book's master adds (a running head, a page number): anchored by its left edge (its right one on
 *  side `r`) and its middle line, fractions of the spread. */
export interface SpreadItem {
  kind: "head" | "number"
  x: number
  y: number
  side: "l" | "r"
  text: string
}
export interface Caption {
  text: string
  page: "L" | "R"
  x: number
  y: number
  w: number
  under: boolean
  alignEnd?: boolean
}
export interface Spread {
  id: string
  layout: string
  label: string
  cls: Cls
  photoIds: (string | null)[]
  slots: Slot[]
  caption?: Caption | null
  captionDropped?: boolean
  /** Text frames made in Design, among the slots by `under`. */
  texts?: SpreadText[]
  /** The master's items as Design left them; given, the engine's own folios are not drawn on this spread. */
  items?: SpreadItem[]
  /** The paper's colour as the book sets it (`#111111` Black; Designer Spec rd-demo-book 1.4); none: the site's page. */
  ground?: string
}
export interface Cover {
  design: CoverDesign
  photoId: string
  title: string
  year: number | string
  color: string
  ink: string
  titleAt: "top" | "low"
  scrim: boolean
  onPhoto: "white" | "ink"
  onSpine: "white" | "ink"
  wash: string
}
interface BookPhoto {
  ratio: number
  focus: Point
  span: boolean | undefined
}
export interface Book {
  slug: string
  title: string
  year: number | string
  note: string
  format: Format
  page: { w: number; h: number }
  seed: number
  captions: Record<string, string>
  photos: Record<string, BookPhoto>
  spreads: Spread[]
  nextSpread: number
  cover: Cover
  color: string
  ink: string
  pageCount: number
  /** How many views the book has (title, its spreads, end: `book3d.ts` `viewsOf`) while `spreads` is still empty:
   *  a book whose pages are drawn by a `face` and not opened yet. */
  views?: number
  /** set by the sample library (demo/books.ts) */
  role?: "shelf" | "hero"
  folder?: string | null
  spare?: string[]
}

/* ───────────────────────── formats and grid ───────────────────────── */

// One page, in cm, of a sample book of each format (its `page`). A spread is two pages side by side.
export const FORMATS: Record<Format, { w: number; h: number }> = {
  landscape: { w: 28, h: 21 },
  square: { w: 21, h: 21 },
  portrait: { w: 21, h: 28 },
}

const M_OUT = 0.065 // outer, top and bottom margin, as a fraction of page width
const M_IN = 0.075 // gutter-side margin
const GAP = 0.018 // gap between photos on one page

// The grid of the book's own page (`book.page`, cm); `format` only names the class the layouts are picked by.
function geom(book: Pick<Book, "page">): Geom {
  const { w: pw, h: ph } = book.page
  const k = (2 * pw) / ph // spread aspect
  const mx = M_OUT / 2,
    mi = M_IN / 2,
    my = (M_OUT * pw) / ph
  const gx = GAP / 2,
    gy = (GAP * pw) / ph
  const box = (side: number): Box => ({ x: side ? 0.5 + mi : mx, y: my, w: 0.5 - mx - mi, h: 1 - 2 * my })
  return { pw, ph, k, a: pw / ph, mx, mi, my, gx, gy, box }
}

// Spine thickness in cm for lay-flat board pages in a hard cover.
export function spineWidthCm(book: { pageCount: number }): number {
  return +(0.6 + book.pageCount * 0.045).toFixed(2)
}
// Spine as drawn when books stand in a row on screen: thicker than print so the title can be read.
// Shelf, editor and reel use this one number so a closed book looks the same everywhere.
export function displaySpineCm(book: { pageCount: number }): number {
  return +(1.6 + book.pageCount * 0.04).toFixed(2)
}

/* ───────────────────────── page modules ───────────────────────── */

// Each module places its photos on one page and scores the result 0..1.
// Rects are fractions of the spread box. r = photo ratios (w/h).
const fitIn = (g: Geom, b: Box, r: number): Box => {
  let w = b.w,
    h = (b.w * g.k) / r
  if (h > b.h) {
    h = b.h
    w = (b.h * r) / g.k
  }
  return { x: b.x + (b.w - w) / 2, y: b.y + (b.h - h) / 2, w, h }
}
const cropLoss = (r: number, target: number) => 1 - Math.min(r / target, target / r)
let RELAX = false // set while looking for a layout of last resort
let STRICT = 0 // set while the engine chooses for itself (see compute)
const area = (rects: Box[]) => rects.reduce((s, q) => s + q.w * q.h, 0)

const MODULES: Record<string, Module> = {
  empty: { n: 0, place: () => ({ rects: [], score: 1 }) },

  // one photo filling the page to its edges
  bleed: {
    n: 1,
    place(g, side, [r]) {
      if (r === undefined) return null
      const loss = cropLoss(r, g.a)
      // up to a third of the photo may go: that is a 3:2 photo on a square page, cropped round its focus point
      if (loss > 0.34 && !RELAX) return null
      return { rects: [{ x: side ? 0.5 : 0, y: 0, w: 0.5, h: 1, mode: "fill" }], score: 1 - 1.4 * loss }
    },
  },

  // a portrait photo at full page height, bleeding off the top, bottom and outer edge
  tall: {
    n: 1,
    place(g, side, [r]) {
      if (r === undefined) return null
      const w = r / g.k
      if ((r > 0.95 || w > 0.5 || w < 0.2) && !RELAX) return null
      const ww = Math.min(0.5, w)
      return { rects: [{ x: side ? 1 - ww : 0, y: 0, w: ww, h: 1, mode: "fill" }], score: 0.86 }
    },
  },

  // one photo at its own shape inside the margins
  fit: {
    n: 1,
    place(g, side, [r]) {
      if (r === undefined) return null
      const b = g.box(side)
      const q = fitIn(g, b, r)
      const af = (q.w * q.h) / (b.w * b.h)
      return { rects: [{ ...q, mode: "fit" }], score: 0.5 + 0.5 * af }
    },
  },

  // one photo with room round it, a little above centre: never a stamp, it keeps at least 60 % of the
  // page's width (an upright photo: of its height)
  small: {
    n: 1,
    place(g, side, [r]) {
      if (r === undefined) return null
      const b = g.box(side)
      const full = fitIn(g, b, r)
      // and at least 27 % of the page's area. Where that leaves no room round it (a wide photo on an upright
      // page) the engine does not use this module at all: the photo is simply set at full width
      const need = Math.max(r < 1 ? 0.8 : 0.72, 0.62 / Math.max(full.w * 2, full.h), Math.sqrt(0.135 / (full.w * full.h)))
      if (need > 0.8 && STRICT) return null
      const s = Math.min(0.94, need)
      const w = full.w * s,
        h = full.h * s
      return { rects: [{ x: b.x + (b.w - w) / 2, y: b.y + (b.h - h) / 2 - b.h * 0.025, w, h, mode: "fit" }], score: 0.72 }
    },
  },

  // one photo set low, on the gutter side: the quiet half of "one large, one small". About half the page
  // wide; the engine itself uses it only beside a page that runs to the edges (see compute)
  low: {
    n: 1,
    place(g, side, [r]) {
      if (r === undefined) return null
      const b = g.box(side)
      let q = fitIn(g, { x: 0, y: 0, w: b.w * 0.62, h: b.h * (r < 1 ? 0.66 : 0.58) }, r)
      // never under a quarter of the page's area, nor under 52 % of its width or height
      const up = Math.min(
        Math.max(1, Math.sqrt(0.125 / (q.w * q.h)), 0.52 / Math.max(q.w * 2, q.h)),
        (b.w * 0.8) / q.w,
        (b.h * 0.8) / q.h,
      )
      q = { x: 0, y: 0, w: q.w * up, h: q.h * up }
      const x = side ? b.x : b.x + b.w - q.w
      const y = b.y + b.h - q.h - g.gy * 2.4 // leaves a line for a caption under it
      return { rects: [{ x, y, w: q.w, h: q.h, mode: "fit" }], score: 0.7 }
    },
  },

  // two side by side at a common height
  cols: {
    n: 2,
    place(g, side, [r1, r2]) {
      if (r1 === undefined || r2 === undefined) return null
      const b = g.box(side)
      let H = ((b.w - g.gx) * g.k) / (r1 + r2)
      if (H > b.h) H = b.h
      if (H / b.h < 0.6 && !RELAX) return null
      const w1 = (H * r1) / g.k,
        w2 = (H * r2) / g.k
      const x0 = b.x + (b.w - (w1 + w2 + g.gx)) / 2,
        y0 = b.y + (b.h - H) / 2
      const rects: Rect[] = [
        { x: x0, y: y0, w: w1, h: H, mode: "fit" },
        { x: x0 + w1 + g.gx, y: y0, w: w2, h: H, mode: "fit" },
      ]
      return { rects, score: 0.45 + 0.55 * (area(rects) / (b.w * b.h)) }
    },
  },

  // two stacked at a common width
  rows: {
    n: 2,
    place(g, side, [r1, r2]) {
      if (r1 === undefined || r2 === undefined) return null
      const b = g.box(side)
      let W = (b.h - g.gy) / (g.k * (1 / r1 + 1 / r2))
      if (W > b.w) W = b.w
      if (W / b.w < 0.52 && !RELAX) return null
      const h1 = (W * g.k) / r1,
        h2 = (W * g.k) / r2
      const x0 = b.x + (b.w - W) / 2,
        y0 = b.y + (b.h - (h1 + h2 + g.gy)) / 2
      const rects: Rect[] = [
        { x: x0, y: y0, w: W, h: h1, mode: "fit" },
        { x: x0, y: y0 + h1 + g.gy, w: W, h: h2, mode: "fit" },
      ]
      return { rects, score: 0.45 + 0.55 * (area(rects) / (b.w * b.h)) }
    },
  },

  // three: one across the top, two under it, all to one width
  tri: {
    n: 3,
    place(g, side, [r1, r2, r3]) {
      if (r1 === undefined || r2 === undefined || r3 === undefined) return null
      const b = g.box(side)
      let W = (b.h - g.gy) / (g.k / r1 + g.k / (r2 + r3))
      if (W > b.w) W = b.w
      if (W / b.w < 0.62 && !RELAX) return null
      const h1 = (W * g.k) / r1
      const H2 = ((W - g.gx) * g.k) / (r2 + r3)
      const x0 = b.x + (b.w - W) / 2,
        y0 = b.y + (b.h - (h1 + g.gy + H2)) / 2
      const w2 = (H2 * r2) / g.k
      const rects: Rect[] = [
        { x: x0, y: y0, w: W, h: h1, mode: "fit" },
        { x: x0, y: y0 + h1 + g.gy, w: w2, h: H2, mode: "fit" },
        { x: x0 + w2 + g.gx, y: y0 + h1 + g.gy, w: W - w2 - g.gx, h: H2, mode: "fit" },
      ]
      return { rects, score: 0.45 + 0.55 * (area(rects) / (b.w * b.h)) }
    },
  },

  // four small frames in two rows, like a piece of a contact sheet, with generous margins
  quad: {
    n: 4,
    place(g, side, [r1, r2, r3, r4]) {
      if (r1 === undefined || r2 === undefined || r3 === undefined || r4 === undefined) return null
      const b = g.box(side)
      let W = (b.h * 0.88 - g.gy) / (g.k / (r1 + r2) + g.k / (r3 + r4))
      if (W > b.w * 0.92) W = b.w * 0.92
      if (W / b.w < 0.56 && !RELAX) return null
      const Ha = ((W - g.gx) * g.k) / (r1 + r2),
        Hb = ((W - g.gx) * g.k) / (r3 + r4)
      const x0 = b.x + (b.w - W) / 2,
        y0 = b.y + (b.h - (Ha + g.gy + Hb)) / 2
      const wa = (Ha * r1) / g.k,
        wb = (Hb * r3) / g.k
      const rects: Rect[] = [
        { x: x0, y: y0, w: wa, h: Ha, mode: "fit" },
        { x: x0 + wa + g.gx, y: y0, w: W - wa - g.gx, h: Ha, mode: "fit" },
        { x: x0, y: y0 + Ha + g.gy, w: wb, h: Hb, mode: "fit" },
        { x: x0 + wb + g.gx, y: y0 + Ha + g.gy, w: W - wb - g.gx, h: Hb, mode: "fit" },
      ]
      return { rects, score: 0.5 + 0.5 * (area(rects) / (b.w * b.h)) }
    },
  },
}

/* ───────────────────────── spread layouts ───────────────────────── */

const mirror = (list: [string, string][]) => list.flatMap(([a, b]) => (a === b ? [[a, b]] : [[a, b], [b, a]]))
const COMBOS = mirror([
  // 1 photo
  ["bleed", "empty"], ["fit", "empty"], ["small", "empty"], ["tall", "empty"],
  // 2
  ["fit", "fit"], ["bleed", "fit"], ["bleed", "small"], ["bleed", "low"], ["fit", "low"], ["fit", "small"],
  ["tall", "fit"], ["tall", "small"], ["cols", "empty"], ["rows", "empty"],
  // 3
  ["cols", "fit"], ["rows", "fit"], ["bleed", "cols"], ["bleed", "rows"], ["tall", "rows"], ["tall", "cols"], ["tri", "empty"],
  // 4
  ["cols", "cols"], ["rows", "rows"], ["cols", "rows"], ["tri", "fit"], ["tri", "bleed"], ["tri", "tall"],
  // 5
  ["quad", "bleed"], ["quad", "fit"], ["quad", "tall"], ["tri", "cols"], ["tri", "rows"],
  // 6
  ["quad", "cols"], ["quad", "rows"], ["tri", "tri"],
]) // prettier-ignore

const MODULE_WORD: Record<string, string> = { bleed: "full page", tall: "tall", fit: "one", small: "small", low: "small, low", cols: "two side by side", rows: "two stacked", tri: "three", quad: "four small" }
function labelOf(key: string): string {
  if (key === "spread") return "Full bleed"
  if (key === "band") return "Panorama band"
  if (key.startsWith("row:")) return ({ "row:1-1": "Two on a line", "row:1-2": "Three on a line", "row:2-1": "Three on a line", "row:2-2": "Four on a line" } as Record<string, string>)[key] ?? key
  const [L, R] = key.split("|")
  const fixed: Record<string, string> = {
    "bleed|empty": "Full page", "fit|empty": "One, with room", "small|empty": "One, small", "tall|empty": "Tall, full height",
    "fit|fit": "Pair", "bleed|fit": "Full page and one", "bleed|small": "Full page and small", "bleed|low": "Full page, small set low",
    "fit|low": "One large, one set low", "fit|small": "Big and small", "cols|cols": "Four, in pairs", "rows|rows": "Four, stacked",
    "quad|bleed": "Contact strip and full page", "tri|tri": "Six",
  } // prettier-ignore
  const own = fixed[key] || fixed[R + "|" + L]
  if (own) return own
  const words = [L, R].filter((m) => m !== "empty").map((m) => MODULE_WORD[String(m)])
  const t = words.join(" and ")
  return t.charAt(0).toUpperCase() + t.slice(1)
}

export const LAYOUTS: readonly string[] = ["spread", "band", "row:1-1", "row:1-2", "row:2-1", "row:2-2", ...COMBOS.map((c) => c.join("|"))]
const KEY_INDEX: Record<string, number> = Object.fromEntries(LAYOUTS.map((k, i) => [k, i]))
const LABELS: Record<string, string> = Object.fromEntries(LAYOUTS.map((k) => [k, labelOf(k)]))
// Every layout the engine lays comes from LAYOUTS, so its key always has an index (-1 is never reached).
const keyAt = (key: string): number => KEY_INDEX[key] ?? -1
/** `v`, read at once past this point: undefined there would have thrown anyway. */
function need<T>(v: T | undefined): T {
  if (v === undefined) throw new TypeError("engine: a value it reads is missing")
  return v
}

const classOfN = (n: number): Cls => (n === 1 ? "airy" : n === 2 ? "pair" : "dense")

// Compute one layout for the given photo ratios. Returns null when it does not suit them.
// `span` says which photos may run across the gutter, where a face or a horizon's one tree would be lost:
// 2 = yes (marked gutter-safe), 1 = only a wide photo, 0 = no. Without it (a layout picked by hand) all may.
// `strict` is the engine choosing for itself; a person picking a layout (strict 0) may have anything.
//   1  the engine laying a spread out again after an edit: a page stays white only opposite a full-page
//      photo, never opposite a framed one (that reads as a photo gone missing)
//   2  the engine planning a book: no page is left white at all
// From 1 up, a photo alone on its page is never a stamp: it keeps 60 % of the page's width or height, and
// the one module below that ("low", about half) only sits beside a page that runs to the edges.
function compute(key: string, ratios: number[], g: Geom, span: number[] | null = null, strictIn: number | boolean = 0): Layout | null {
  const strict = +strictIn
  const n = ratios.length
  const across = span ? span[0] : 2
  if (key === "spread") {
    if (n !== 1 || !across) return null
    const r = ratios[0]
    if (r === undefined) return null
    const loss = cropLoss(r, g.k)
    if (across === 1 && loss > 0.3) return null
    // a wide book crops a 3:2 photo to a panorama; allowed, but it scores low and is used sparingly
    if ((r < 1.25 || loss > 0.45) && !(RELAX && strict < 2)) return null
    return { key, cls: "bleed", heavy: 0, score: 1 - 1.2 * loss, rects: [{ x: 0, y: 0, w: 1, h: 1, mode: "fill", page: "both" }] }
  }
  if (key === "band") {
    // one photo edge to edge across both pages, white above and below
    if (n !== 1 || !across) return null
    const r = ratios[0]
    if (r === undefined) return null
    if (across === 1 && r < 1.6) return null
    const h = Math.min(0.72, g.k / r)
    const loss = cropLoss(r, g.k / h)
    if (r < 1.4 || loss > 0.3 || h < 0.42) return null
    return { key, cls: "bleed", heavy: 0, score: 0.95 - 1.4 * loss, rects: [{ x: 0, y: (1 - h) / 2 - 0.015, w: 1, h, mode: "fill", page: "both" }] }
  }
  if (key.startsWith("row:")) {
    // photos on one line across the spread: common height, widths by shape
    const [a, b] = key.slice(4).split("-").map(Number)
    if (a === undefined || b === undefined || a + b !== n) return null
    const bl = g.box(0),
      br = g.box(1)
    const sum = (arr: number[]) => arr.reduce((s, v) => s + v, 0)
    const rl = ratios.slice(0, a),
      rr = ratios.slice(a)
    const H = Math.min(bl.h * 0.74, ((bl.w - (a - 1) * g.gx) * g.k) / sum(rl), ((br.w - (b - 1) * g.gx) * g.k) / sum(rr))
    // (with two to a page the engine wants the line taller: four small frames in a row read as a film strip)
    if (H / bl.h < (strict && n > 2 ? 0.6 : 0.4)) return null
    const y = bl.y + (bl.h - H) / 2 - bl.h * 0.02
    const rects: Rect[] = []
    const lay = (box: Box, rs: number[], page: "L" | "R") => {
      const total = sum(rs.map((r) => (H * r) / g.k)) + (rs.length - 1) * g.gx
      // each group starts from its outer margin, so the two outer margins of the spread are equal
      let x = page === "L" ? box.x : box.x + box.w - total
      for (const r of rs) {
        const w = (H * r) / g.k
        rects.push({ x, y, w, h: H, mode: "fit", page })
        x += w + g.gx
      }
    }
    lay(bl, rl, "L")
    lay(br, rr, "R")
    // a photo that has a page to itself on the line is not a stamp either
    // (an upright photo on a line with a wide one comes out narrow and short at once: it is set another way)
    if (strict && ((a === 1 && need(rects[0]).w < 0.3 && H < 0.66) || (b === 1 && need(rects[n - 1]).w < 0.3 && H < 0.66))) return null
    const fill = area(rects) / (2 * bl.w * bl.h)
    if (fill < 0.3) return null
    return { key, cls: classOfN(n), heavy: 0, score: 0.56 + 0.5 * fill, rects }
  }
  const [L = "", R = ""] = key.split("|")
  const mL = need(MODULES[L]),
    mR = need(MODULES[R])
  const nL = mL.n,
    nR = mR.n
  if (nL + nR !== n) return null
  const edge = (m: string) => m === "bleed" || m === "tall"
  if (strict && (L === "empty" || R === "empty") && (strict >= 2 || (L !== "bleed" && R !== "bleed"))) return null
  if (strict && ((L === "low" && !edge(R)) || (R === "low" && !edge(L)))) return null
  STRICT = strict
  const pl = mL.place(g, 0, ratios.slice(0, nL))
  const pr = mR.place(g, 1, ratios.slice(nL))
  STRICT = 0
  if (!pl || !pr) return null
  const rects: Rect[] = [...pl.rects.map((q): Rect => ({ ...q, page: "L" })), ...pr.rects.map((q): Rect => ({ ...q, page: "R" }))]
  let score = ((nL ? pl.score * nL : 0) + (nR ? pr.score * nR : 0)) / n
  const areaL = area(pl.rects),
    areaR = area(pr.rects)
  if (edge(L) !== edge(R) && n >= 2) score += 0.06 // a page that runs to the edge next to a quiet one reads well
  if (edge(L) && edge(R)) score -= 0.25
  // a full page facing an empty one is a statement, like a full-bleed spread
  const cls = n === 1 && (L === "bleed" || R === "bleed") ? "bleed" : classOfN(n)
  return { key, cls, heavy: areaL > areaR * 1.15 ? -1 : areaR > areaL * 1.15 ? 1 : 0, score, rects }
}

function candidates(ratios: number[], g: Geom, span: number[] | null = null, strictIn: number | boolean = 0): Layout[] {
  const strict = +strictIn
  const out: Layout[] = []
  const run = (level: number, relax: boolean, cost: number) => {
    RELAX = relax
    for (const key of LAYOUTS) {
      const c = compute(key, ratios, g, span, level)
      if (c) out.push(cost ? { ...c, score: c.score - cost } : c)
    }
    RELAX = false
  }
  // laying a spread out again after an edit, a white page is the last thing tried: a photo left alone on its
  // spread runs across both pages if it may, and only otherwise fills one page and leaves the other white
  if (strict === 1) run(2, false, 0)
  if (!out.length) run(strict, false, 0)
  // before a page is left white beside a framed photo, the photos are cropped harder than usual
  if (!out.length && strict) run(strict, true, 3)
  // the planner takes no for an answer: it then groups the photos another way (see planBook)
  if (strict >= 2) return out.sort((a, b) => b.score - a.score || keyAt(a.key) - keyAt(b.key))
  // nothing without a white page opposite a framed photo: allowed as a last resort, at a price
  if (!out.length && strict) run(0, false, 3)
  if (!out.length) run(0, true, strict ? 4 : 1)
  return out.sort((a, b) => b.score - a.score || keyAt(a.key) - keyAt(b.key))
}

/* ───────────────────────── sequence planner ───────────────────────── */

// Deterministic noise in [-1, 1]
function noise(seed: number, a: number, b: number): number {
  let h = (seed * 374761393 + a * 668265263 + b * 2147483647) | 0
  h = Math.imul(h ^ (h >>> 13), 1274126177)
  h ^= h >>> 16
  return ((h >>> 0) / 4294967295) * 2 - 1
}

const MAX_GROUP = 6
const BLANK = LAYOUTS.map((k) => k.includes("empty")) // one page of the spread stays white

type Want = Cls | "close"
// The book is paced in sections: a quiet spread, a pair, one or two dense spreads, then a full bleed.
// (none: a seed that is not a whole number ≥ 0, which fits no class)
function targetClass(s: number, S: number, dense: boolean, seed = 0): Want | undefined {
  if (s === 0) return "bleed"
  if (s === S - 1) return "close"
  const cycle: Cls[] = dense ? ["airy", "pair", "dense", "dense", "bleed"] : ["airy", "pair", "dense", "airy", "bleed"]
  return cycle[(s - 1 + seed) % cycle.length] // each book enters the cycle at its own point, so two books do not open alike
}

interface Group {
  start: number
  n: number
  layout: Layout
}

// Split the photo sequence into S spreads and pick a layout for each, maximising quality + rhythm.
// spanCode[i]: 2 = photo i is gutter-safe, 0 = it is not, 1 = nobody has looked (then only the opening
// spread may run it across both pages, and only if it is wide).
// level 2 (the default) leaves no page white and returns null when the photos cannot be shared out over S
// spreads that way; level 1 is the fallback for a set that cannot fill any book (a single upright photo).
function planSequence(
  ratios: number[],
  S: number,
  g: Geom,
  seed: number,
  captioned: boolean[] = [],
  spanCode: number[] = [],
  whole: boolean[] = [],
  level = 2,
): Group[] | null {
  const n = ratios.length
  // a captioned photo needs white near it: keep it out of full-bleed slots that have no empty page opposite;
  // a photo marked "show it whole" never goes into a slot that crops it
  const capCost = (L: Layout, start: number) => {
    let cost = 0
    const roomy = L.key === "band" || BLANK[keyAt(L.key)]
    L.rects.forEach((q, k) => {
      if (q.mode !== "fill") return
      if (captioned[start + k] && !roomy) cost += 2.5 // its caption would have nowhere to go
      if (whole[start + k]) cost += 6
    })
    return cost
  }
  const dense = n / S > 2
  const roomy = Math.ceil(n / S) + 1
  const candCache = new Map<number, Layout[]>()
  const cand = (i: number, c: number, s: number): Layout[] => {
    const opener = s === 0 ? 1 : 0
    const id = (i * 8 + c) * 2 + opener
    if (!candCache.has(id)) {
      const code = spanCode[i] ?? 1
      candCache.set(id, candidates(ratios.slice(i, i + c), g, c === 1 ? [code === 2 ? 2 : code === 1 && opener ? 1 : 0] : null, level))
    }
    return candCache.get(id) as Layout[]
  }
  // a white page is allowed about once in thirty pages; more of them read as holes
  const A = Math.max(1, Math.min(3, Math.round(S / 15)))
  const B = A + 1
  const CLS: Record<Cls, number> = { bleed: 0, airy: 1, pair: 2, dense: 3 }
  // with no white pages the quiet spread of each section is a pair: two photos, one to a page
  const quiet = (cls: Cls) => cls === "airy" || (level >= 2 && cls === "pair")
  const fits = (cls: Cls, want: Want | undefined) => (want === "close" ? quiet(cls) || cls === "bleed" : want === "airy" ? quiet(cls) : cls === want)
  const K = LAYOUTS.length + 1
  const memoV = new Float32Array((n + 1) * (S + 1) * K * 4 * B)
  const seen = new Uint8Array(memoV.length)
  const memoC = new Int8Array(memoV.length)
  const memoL = new Int16Array(memoV.length)
  // state: i photos used, s spreads used, last layout (index, -1 = none), spreads since the last full bleed (0..3),
  // white pages used so far (0..A)
  function best(i: number, s: number, last: number, since: number, lastCls: number, bl: number): number {
    if (s === S) return i === n ? 0 : -1e9
    const id = (((i * (S + 1) + s) * K + (last + 1)) * 4 + since) * B + bl
    const memo = memoV[id]
    if (seen[id] && memo !== undefined) return memo
    let bv = -1e9,
      bc = 0,
      bk = -1
    const left = S - s - 1
    const want = targetClass(s, S, dense, seed)
    for (let c = 1; c <= MAX_GROUP; c++) {
      const rest = n - i - c
      if (rest < left || rest > left * MAX_GROUP) continue
      const list = cand(i, c, s)
      for (const L of list.slice(0, 10)) {
        const ki = keyAt(L.key)
        const cls = CLS[L.cls]
        let v = L.score + 0.1 * noise(seed, i * 31 + c, ki) - capCost(L, i)
        if (ki === last) v -= 1.2
        // a white page is a rest: never on the first or last spread, never two running, and rarely at all
        const blank = BLANK[ki]
        if (blank) v -= (s === 0 || s === S - 1 ? 1.2 : 0.5) + (last >= 0 && BLANK[last] ? 1.0 : 0) + (bl >= A ? 3 : 0)
        if (cls === lastCls && cls === 1) v -= 0.3
        if (L.cls === "bleed") v += since >= 3 ? 0.25 : -0.9
        if (fits(L.cls, want)) v += 0.42
        v -= 0.11 * Math.max(0, c - roomy) ** 2 // do not sweep the leftovers into one crowded spread
        if (s === S - 1 && L.cls === "dense") v -= 0.9
        if (s === 0) v += L.cls === "bleed" ? (L.key === "spread" ? 0.6 : 0.4) : L.cls === "dense" ? -0.7 : L.key.includes("bleed") ? 0.1 : 0
        const nx = best(i + c, s + 1, ki, L.cls === "bleed" ? 0 : Math.min(3, since + 1), cls, blank ? Math.min(A, bl + 1) : bl)
        if (nx <= -1e8) continue // the rest of the book cannot be laid out from here
        if (v + nx > bv) {
          bv = v + nx
          bc = c
          bk = ki
        }
      }
    }
    seen[id] = 1
    memoV[id] = bv
    memoC[id] = bc
    memoL[id] = bk
    return bv
  }
  const out: Group[] = []
  let i = 0,
    s = 0,
    last = -1,
    since = 3,
    lastCls = -1,
    used = 0
  if (best(0, 0, -1, 3, -1, 0) <= -1e8) return null
  while (s < S) {
    best(i, s, last, since, lastCls, used)
    const id = (((i * (S + 1) + s) * K + (last + 1)) * 4 + since) * B + used
    const c = memoC[id]
    if (!c) return null
    const L = cand(i, c, s).find((x) => keyAt(x.key) === memoL[id]) as Layout
    out.push({ start: i, n: c, layout: L })
    i += c
    s++
    last = keyAt(L.key)
    if (BLANK[last]) used = Math.min(A, used + 1)
    since = L.cls === "bleed" ? 0 : Math.min(3, since + 1)
    lastCls = CLS[L.cls]
  }
  // Second pass. The grouping stays; each spread re-picks its layout with a cost for layouts the
  // book has already used, and no layout may take more than a fifth of the book.
  const family = (key: string) => (key.includes("|") ? key.split("|").sort().join("|") : key.replace(/\d-\d/, (m) => m.split("-").sort().join("-")))
  const cap = Math.max(1, Math.floor(out.length / 5))
  const usedKey: Record<string, number> = {},
    usedFam: Record<string, number> = {},
    usedMod: Record<string, number> = {}
  const bigMods = (key: string) => ["tri", "quad", "cols", "rows", "tall", "row:"].filter((m) => key.includes(m))
  let prev: Layout | null = null,
    sinceBleed = 3,
    blankRun = 0,
    blanks = 0
  out.forEach((gr, idx) => {
    const want = targetClass(idx, out.length, dense, seed)
    let pick: Layout | null = null,
      pv = -1e9
    // if the next spread can only be a photo facing a white page, this one must not have one
    const nx = out[idx + 1]
    const nextMustBlank = !!nx && cand(nx.start, nx.n, idx + 1).every((L) => BLANK[keyAt(L.key)] || L.cls === "bleed")
    const edge = idx === 0 || idx === out.length - 1
    const wasBlank = BLANK[keyAt(gr.layout.key)]
    // passes relax in order: the one-fifth cap, then how far apart full bleeds sit, then white pages
    for (const pass of [0, 1, 2, 3]) {
      for (const L of cand(gr.start, gr.n, idx)) {
        if (prev && L.key === prev.key) continue
        // only a spread the first pass already left with a white page may have one, and never the first or last
        if (BLANK[keyAt(L.key)] && pass < 3 && (!wasBlank || blanks >= A || edge)) continue
        if (L.cls === "bleed" && sinceBleed < (pass >= 2 ? 1 : 3)) continue
        if (pass === 0 && (usedFam[family(L.key)] || 0) >= cap) continue
        // white pages: never two spreads running if there is a choice, never three
        if (BLANK[keyAt(L.key)] && blankRun >= (pass < 3 ? 1 : 2)) continue
        if (BLANK[keyAt(L.key)] && nextMustBlank && pass < 3) continue
        // a layout that would lose a caption, or crop a photo marked "whole", only when nothing else is left
        if (pass < 3 && capCost(L, gr.start) > 0) continue
        let v = L.score + 0.14 * noise(seed + 7, gr.start, keyAt(L.key)) - capCost(L, gr.start)
        v -= 0.45 * (usedKey[L.key] || 0) + 0.3 * (usedFam[family(L.key)] || 0)
        if (prev && L.heavy !== 0 && L.heavy === prev.heavy) v -= 0.12
        if (prev && family(L.key) === family(prev.key)) v -= 0.3
        for (const m of bigMods(L.key)) {
          v -= 0.14 * (usedMod[m] || 0) // the same building block again and again reads as a template
          if (prev && prev.key.includes(m)) v -= m === "tri" || m === "quad" ? 0.6 : 0.25
        }
        if (fits(L.cls, want)) v += 0.42
        if (L.cls === "bleed") v += 0.25
        if (idx === 0) v += L.cls === "bleed" ? (L.key === "spread" ? 0.6 : 0.4) : L.key.includes("bleed") ? 0.1 : 0
        if (idx === out.length - 1 && (L.key.includes("small") || L.key.includes("low"))) v -= 0.2
        if (v > pv) {
          pv = v
          pick = L
        }
      }
      if (pick) break
    }
    if (pick) gr.layout = pick
    usedKey[gr.layout.key] = (usedKey[gr.layout.key] || 0) + 1
    usedFam[family(gr.layout.key)] = (usedFam[family(gr.layout.key)] || 0) + 1
    for (const m of bigMods(gr.layout.key)) usedMod[m] = (usedMod[m] || 0) + 1
    sinceBleed = gr.layout.cls === "bleed" ? 0 : sinceBleed + 1
    blankRun = BLANK[keyAt(gr.layout.key)] ? blankRun + 1 : 0
    if (blankRun) blanks++
    prev = gr.layout
  })
  return out
}

/* ───────────────────────── colour helpers ───────────────────────── */

export function hexToRgb(hex: string): [number, number, number] {
  const h = hex.replace("#", "")
  return [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16)) as [number, number, number]
}
const toHex = (r: number, g: number, b: number) =>
  "#" + [r, g, b].map((v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, "0")).join("")
export function luminance(hex: string): number {
  const lin = (v: number) => {
    v /= 255
    return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4)
  }
  const [r, g, b] = hexToRgb(hex)
  return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b)
}
function rgbToHsl(r: number, g: number, b: number): [number, number, number] {
  r /= 255
  g /= 255
  b /= 255
  const mx = Math.max(r, g, b),
    mn = Math.min(r, g, b)
  let h = 0,
    s = 0
  const l = (mx + mn) / 2
  if (mx !== mn) {
    const d = mx - mn
    s = l > 0.5 ? d / (2 - mx - mn) : d / (mx + mn)
    h = mx === r ? (g - b) / d + (g < b ? 6 : 0) : mx === g ? (b - r) / d + 2 : (r - g) / d + 4
    h /= 6
  }
  return [h, s, l]
}
function hslToHex(h: number, s: number, l: number): string {
  const f = (n: number) => {
    const k = (n + h * 12) % 12
    const a = s * Math.min(l, 1 - l)
    return 255 * (l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1)))
  }
  return toHex(f(0), f(8), f(4))
}
interface Tune {
  s?: number
  l?: number
  sMax?: number
  sMin?: number
  lMin?: number
  lMax?: number
}
export function tune(hex: string, { s, l, sMax, sMin, lMin, lMax }: Tune = {}): string {
  let [h, ss, ll] = rgbToHsl(...hexToRgb(hex))
  if (s != null) ss = s
  if (l != null) ll = l
  if (sMax != null) ss = Math.min(ss, sMax)
  if (sMin != null) ss = Math.max(ss, sMin)
  if (lMin != null) ll = Math.max(ll, lMin)
  if (lMax != null) ll = Math.min(ll, lMax)
  return hslToHex(h, ss, ll)
}
// Text colour that reads on a given ground.
export const inkOn = (hex: string) => (luminance(hex) > 0.36 ? "#121311" : "#ffffff")
// Book cloth: the photo's colour brought into the range real book cloth comes in.
export const clothFrom = (hex: string) => tune(hex, { sMax: 0.48, lMin: 0.24, lMax: 0.42 })
// Pale tint of a cloth colour for blind-stamped type on it.
export const stampOn = (hex: string) => (luminance(hex) > 0.36 ? tune(hex, { l: 0.16, sMax: 0.4 }) : tune(hex, { l: 0.9, sMax: 0.35 }))

/* ───────────────────────── the book ───────────────────────── */

type Plan = Pick<Book, "format" | "page" | "photos">
// When the engine itself has to choose a layout (not the person), a photo crosses the gutter only if it is marked safe.
const autoSpan = (book: Plan, photoIds: (string | null)[]) => {
  const [pid] = photoIds
  return photoIds.length === 1 ? [pid && need(book.photos[pid]).span === true ? 2 : 0] : null
}
const ratiosOf = (book: Plan, photoIds: (string | null)[]) => photoIds.map((pid) => (pid ? need(book.photos[pid]).ratio : 1.5))

function buildSpread(book: Plan, id: string, key: string, photoIds: (string | null)[], prevSlots: Slot[] = []): Spread {
  const g = geom(book)
  const ratios = ratiosOf(book, photoIds)
  let L = compute(key, ratios, g)
  if (!L) L = need(candidates(ratios, g, autoSpan(book, photoIds), photoIds.every(Boolean))[0])
  const keep: Record<string, Slot> = Object.fromEntries(prevSlots.filter((s) => s.photoId).map((s) => [s.photoId, s]))
  const slots = L.rects.map((q, i): Slot => {
    const pid = photoIds[i] ?? null
    const old = pid ? keep[pid] : undefined
    const meta = pid ? book.photos[pid] : null
    return {
      id: `${id}.${i}`,
      x: q.x, y: q.y, w: q.w, h: q.h,
      mode: q.mode, page: q.page,
      photoId: pid,
      focus: old ? old.focus : meta ? { ...meta.focus } : { x: 0.5, y: 0.5 },
      zoom: old ? old.zoom : 1,
    } // prettier-ignore
  })
  return { id, layout: L.key, label: LABELS[L.key] ?? labelOf(L.key), cls: L.cls, photoIds: [...photoIds], slots }
}

// Captions are set at CAP_SIZE % of the page height, CAP_GAP under their photo, and end CAP_CLEAR above the page number.
const CAP_SIZE = 1.85,
  CAP_LINE = 1.3
function withCaptions(book: Book): Book {
  const g = geom(book)
  const caps = book.captions || {}
  const capGap = g.gy * 0.9,
    capH = (CAP_SIZE * CAP_LINE) / 100
  // the page number sits 2.4 % of the spread width above the foot; a caption ends clear of it
  const capTopMax = 1 - 0.024 * g.k - 0.00625 - 0.014 - capH
  const spreads = book.spreads.map((sp0) => {
    // slots moved to make room for a caption last time go back first, so this can be run any number of times
    let sp: Spread = sp0.slots.some((s) => s.base)
      ? {
          ...sp0,
          slots: sp0.slots.map((s) => {
            if (!s.base) return s
            const { base, ...rest } = s
            return { ...rest, ...base }
          }),
        }
      : sp0
    const first = sp.slots.find((s) => s.photoId && caps[s.photoId])
    if (first && first.mode === "fit" && sp.layout !== "band" && first.page !== "both") {
      // a caption has a line of its own under its photo; nothing else is ever under that line
      const mine = sp.slots.filter((s) => s.page === first.page)
      const lowest = Math.max(...mine.map((s) => s.y + s.h))
      const foot = first.y + first.h
      const under = mine.filter((s) => s !== first && s.y >= foot - 0.005)
      const need = foot + capGap - capTopMax
      if (under.length) {
        // frames below it: they move down by the caption's line, and everything on the page gets a little
        // smaller so the block of photos stays where it was
        const add = Math.max(0, capGap * 2.3 + capH - (Math.min(...under.map((s) => s.y)) - foot))
        const top = Math.min(...mine.map((s) => s.y))
        const x0 = Math.min(...mine.map((s) => s.x)),
          x1 = Math.max(...mine.map((s) => s.x + s.w))
        const f = (lowest - top - add) / (lowest - top)
        const cx = (x0 + x1) / 2
        if (add > 0)
          sp = {
            ...sp,
            slots: sp.slots.map((s) =>
              s.page !== first.page
                ? s
                : { ...s, base: { x: s.x, y: s.y, w: s.w, h: s.h }, x: cx + (s.x - cx) * f, y: top + (s.y - top) * f + (under.includes(s) ? add : 0), w: s.w * f, h: s.h * f },
            ),
          }
      } else if (need > 0.0005) {
        // it reaches the foot of the page: everything on that page closes up a little towards the top
        const b = g.box(first.page === "R" ? 1 : 0)
        const top = Math.min(b.y, ...mine.map((s) => s.y))
        const f = (capTopMax - capGap - top) / (lowest - top)
        const cx = b.x + b.w / 2
        sp = {
          ...sp,
          slots: sp.slots.map((s) =>
            s.page !== first.page ? s : { ...s, base: { x: s.x, y: s.y, w: s.w, h: s.h }, x: cx + (s.x - cx) * f, y: top + (s.y - top) * f, w: s.w * f, h: s.h * f },
          ),
        }
      }
    }
    let caption: Caption | null = null
    const wanted = sp.slots.some((s) => s.photoId && caps[s.photoId])
    for (const s of sp.slots) {
      const text = s.photoId && caps[s.photoId]
      if (!text) continue
      if (s.mode === "fit" || sp.layout === "band") {
        // under the photo, on its left edge (a band runs off the paper, so its caption starts at the margin)
        caption = { text, page: s.page === "both" || !s.page ? "L" : s.page, x: Math.max(s.x, g.mx), y: s.y + s.h + capGap, w: Math.max(Math.min(s.w, 0.5 - g.mx - g.mi), 0.16), under: true }
      } else {
        // full page or full spread: caption goes on the empty facing page, if there is one
        const [Lm, Rm] = sp.layout.includes("|") ? sp.layout.split("|") : ["x", "x"]
        const side = Lm === "empty" ? 0 : Rm === "empty" ? 1 : -1
        if (side >= 0) {
          const b = g.box(side)
          // on the facing page, at the foot: its last line ends where a caption under a photo would
          caption = { text, page: side ? "R" : "L", x: side ? b.x : b.x, y: capTopMax + capH, w: b.w, under: false, alignEnd: !side }
        }
      }
      if (caption) break
    }
    return { ...sp, caption, captionDropped: wanted && !caption }
  })
  return { ...book, spreads, pageCount: spreads.length * 2 }
}

interface CoverSpec {
  design: CoverDesign
  photoId: string
  title: string
  year: number | string
  color?: string | undefined
}
function coverFrom(photos: Photo[], { design, photoId, title, year, color }: CoverSpec): Cover {
  const p = need(photos.find((x) => x.id === photoId) || photos[0])
  const base =
    color ||
    p.palette.find((c) => {
      const [, s, l] = rgbToHsl(...hexToRgb(c))
      return s > 0.12 && l > 0.15 && l < 0.8
    }) ||
    p.palette[0]
  const cloth = color || clothFrom(need(base))
  // where on the photo the title sits (design A: bottom-left cell) decides its colour
  // design A sets its title where the photograph is calmest: low left by default, top left if that is clearly quieter
  const cell = (a: number, b: number, arr: number[] | undefined, d: number) => (arr ? ((arr[a] ?? NaN) + (arr[b] ?? NaN)) / 2 : d)
  const texB = cell(6, 7, p.tex, 0.1),
    texT = cell(0, 1, p.tex, 0.1)
  const titleAt = texT < texB * 0.7 ? "top" : "low"
  const busy = Math.min(texB, texT) > 0.17 || (titleAt === "low" ? texB : texT) > 0.2
  const lumBL = titleAt === "top" ? cell(0, 1, p.lum, 0.3) : cell(6, 7, p.lum, 0.3)
  const lumMid = p.lum ? (p.lum[3] ?? NaN) : 0.3
  return {
    design,
    photoId: p.id,
    title,
    year,
    color: cloth,
    ink: stampOn(cloth),
    titleAt,
    scrim: busy,
    onPhoto: busy ? "white" : lumBL > 0.6 ? "ink" : "white",
    onSpine: lumMid > 0.66 ? "ink" : "white",
    wash: color || tune(need(base), { sMin: 0.18, sMax: 0.6, lMin: 0.42, lMax: 0.6 }),
  }
}

export interface PlanOptions {
  title?: string
  year?: number | string
  format?: Format
  coverDesign?: CoverDesign
  coverPhotoId?: string
  /** a photo object used for the cover only (it is then not among `photos`, so it is on no page) */
  coverPhoto?: Photo
  pages?: number
  seed?: number
  note?: string
  slug?: string
  captions?: Record<string, string>
  color?: string
  density?: number
}

// Build a book from photos (manifest photo objects, already in the order to use).
export function planBook(photos: Photo[], opts: PlanOptions = {}): Book {
  const { title = "Untitled", year = "", format = "landscape", coverDesign = "A", coverPhotoId, coverPhoto, pages, seed = 1, note = "", slug = "", captions = {}, color, density } = opts
  const page = { ...FORMATS[format] }
  const g = geom({ page })
  const n = photos.length
  const d = density || (n <= 20 ? 2.4 : 2.6)
  let S = pages ? Math.round(pages / 2) : Math.round(n / d)
  S = Math.max(Math.ceil(n / 5), Math.min(n, S), 1)
  const plan: Plan = {
    format,
    page,
    // span: may this photo run across the gutter? true / false when someone has looked (photo.gutterSafe), else undefined
    photos: Object.fromEntries(photos.map((p) => [p.id, { ratio: p.ratio, focus: p.focus || { x: 0.5, y: 0.5 }, span: p.gutterSafe }])),
  }
  // No page is left white. A photo has a spread to itself only when it may run across the gutter, so a set
  // with few of those cannot fill as many spreads as were asked for: the book then gets shorter, never holed.
  const sequence = (s: number, level: number) =>
    planSequence(
      photos.map((p) => p.ratio),
      s,
      g,
      seed,
      photos.map((p) => !!captions[p.id]),
      photos.map((p) => (p.gutterSafe === true ? 2 : p.gutterSafe === false ? 0 : 1)),
      photos.map((p) => !!p.noCrop),
      level,
    )
  let groups: Group[] | null = null
  for (let s = S; s >= Math.ceil(n / MAX_GROUP) && s >= 1 && !groups; s--) groups = sequence(s, 2)
  if (!groups) groups = sequence(S, 1) as Group[]
  const spreads = groups.map((gr, i) =>
    buildSpread(
      plan,
      `${slug || "b"}-s${i + 1}`,
      gr.layout.key,
      photos.slice(gr.start, gr.start + gr.n).map((p) => p.id),
    ),
  )
  const cover = coverFrom(coverPhoto ? [coverPhoto, ...photos] : photos, {
    design: coverDesign,
    photoId: coverPhoto ? coverPhoto.id : coverPhotoId || need(photos[0]).id,
    title,
    year,
    color,
  })
  const bookColor = cover.design === "A" || cover.design === "D" ? cover.wash : cover.color
  const book: Book = {
    slug, title, year, note, format, page, seed, captions,
    photos: plan.photos,
    spreads,
    nextSpread: groups.length + 1,
    cover,
    color: bookColor,
    ink: inkOn(bookColor),
    pageCount: spreads.length * 2,
  } // prettier-ignore
  return withCaptions(book)
}

// (core/engine.js 746: the editor's operations below it are not ported, spec rd-shelf 1)
export const replaceSpread = (book: Book, index: number, spread: Spread) =>
  withCaptions({ ...book, spreads: book.spreads.map((s, i) => (i === index ? spread : s)) })

/* ───────────────────────── DOM renderers ───────────────────────── */

const pct = (v: number) => (v * 100).toFixed(3) + "%"
const el = (tag: string, cls?: string, style?: string): HTMLElement => {
  const e = document.createElement(tag)
  if (cls) e.className = cls
  if (style) e.setAttribute("style", style)
  return e
}
const SIZES: readonly PhotoSize[] = [160, 640, 1600, 3840]
/** The file of `photo` at `res`; with none there, the nearest size the photo has, the larger first. The kit's files
 *  are addressed from the page (`./shelf/…`); blob: URLs pass as they are. */
export const photoUrl = (photo: Photo, res: PhotoSize = 640): string => {
  const at = SIZES.indexOf(res)
  for (let step = 0; step < SIZES.length; step++) {
    for (const size of [SIZES[at + step], SIZES[at - step]]) {
      const u = size && photo.src[size]
      if (u) return u
    }
  }
  return ""
}

/** The colour a photo's place holds until its picture arrives (Designer Spec rd-demo-book-1 1, 5): `tone`, else
 *  `dominant`; none: a picture that does not arrive leaves the empty look. */
export const colourOf = (photo: Photo): string | undefined => photo.tone || photo.dominant || undefined

function slotImg(slot: Slot, photo: Photo): HTMLImageElement {
  const img = el("img") as HTMLImageElement
  img.alt = photo.description || ""
  img.draggable = false
  img.decoding = "async"
  img.loading = "lazy"
  img.style.objectPosition = `${(slot.focus.x * 100).toFixed(1)}% ${(slot.focus.y * 100).toFixed(1)}%`
  if (slot.zoom && slot.zoom !== 1) {
    img.style.transform = `scale(${slot.zoom})`
    img.style.transformOrigin = `${(slot.focus.x * 100).toFixed(1)}% ${(slot.focus.y * 100).toFixed(1)}%`
  }
  return img
}

const turned = (angle: number | undefined) => (angle ? `;rotate:${String(angle)}deg` : "")

// .ps-pb-slot — a photo's frame. With a style (Designer spec rd-demo-1 4.2, 4.6): the mat, the line and the corners
// on the frame, the photo inside them in `.ps-pb-slot-in`; a turn about the frame's middle.
function slotEl(s: Slot, photo: Photo, photoId: string, res: PhotoSize): HTMLElement {
  const box = `left:${pct(s.x)};top:${pct(s.y)};width:${pct(s.w)};height:${pct(s.h)}`
  const look = s.look
  const vars = look
    ? `;--ps-mat:${String(look.mat)};--ps-line:${String(look.line)};--ps-corners:${String(look.corners)};--ps-mat-color:${look.mat > 0 ? "#ffffff" : "transparent"}`
    : ""
  const d = el("div", "ps-pb-slot" + (s.mode === "fill" ? " is-bleed" : ""), box + turned(s.angle) + vars)
  d.dataset.slot = s.id
  d.dataset.page = s.page
  d.dataset.photo = photoId
  if (look) {
    d.dataset.look = ""
    if (look.line > 0) d.dataset.line = ""
  }
  const ground = look ? el("div", "ps-pb-slot-in") : d
  if (ground !== d) d.append(ground)
  // the frame (inside the mat when it has a style) holds the photo's colour until the picture arrives, and keeps it
  // when the picture does not; nothing is said (Designer Spec rd-demo-book-1 5). A photo with no colour that fails
  // to load: its frame takes the empty-frame look and the image goes (spec rd-shelf 4.6)
  arrive(slotImg(s, photo), {
    ground,
    colour: colourOf(photo),
    src: photoUrl(photo, res),
    late: photo.late,
    forced: photo.failed,
    lost: (img) => {
      img.remove()
      ground.classList.add("is-empty")
    },
  })
  return d
}

// .ps-pb-text — a text frame made in Design: the book's type, whole lines (Designer spec rd-demo-1 4.4, 4.6).
function textEl(t: SpreadText): HTMLElement {
  const d = el("div", "ps-pb-text", `left:${pct(t.x)};top:${pct(t.y)};width:${pct(t.w)};height:${pct(t.h)}` + turned(t.angle))
  d.dataset.style = t.style
  const box = el("div")
  const lines = el("div")
  lines.textContent = t.lines.join("\n")
  box.append(lines)
  d.append(box)
  return d
}

// .ps-pb-item — a running head or a page number of the book's master (Designer spec rd-demo-1 4.4, 4.6).
function itemEl(it: SpreadItem): HTMLElement {
  const d = el("div", "ps-pb-item", `left:${pct(it.x)};top:${pct(it.y)}`)
  d.dataset.kind = it.kind
  d.dataset.side = it.side
  d.textContent = it.text
  return d
}

/** A page as its owner draws it, filling its positioned parent; `dispose` is called when the engine's page drops it. */
export type Face = HTMLElement & { dispose?: () => void }
/** The page `side` of view `view` (`book3d.ts` `viewsOf`: 0 the title, spread i is view i + 1) at `res`; `null`: the
 *  paper alone. */
export type FaceOf = (book: Book, view: number, side: "L" | "R", res: PhotoSize) => Face | null

// Every paper holding a face (`data-face`), with how to ask for it again.
interface Held {
  ask: (res: PhotoSize) => Face | null
  face: Face | null
  res: PhotoSize
}
const held = new WeakMap<Element, Held>()
/** Put the face `ask` gives at `res` into `paper` (marked `data-face`), where `dropFaces` and `refaceAt` find it. */
export function holdFace(paper: HTMLElement, side: "L" | "R", res: PhotoSize, ask: Held["ask"]) {
  const face = ask(res)
  paper.dataset.face = side
  if (face) paper.append(face)
  held.set(paper, { ask, face, res })
}
const papersIn = (root: ParentNode): Element[] => {
  const all = [...root.querySelectorAll("[data-face]")]
  return root instanceof Element && root.matches("[data-face]") ? [root, ...all] : all
}
/** Dispose every face under `root` (`root` included): its page is being dropped. */
export function dropFaces(root: ParentNode) {
  for (const paper of papersIn(root)) {
    const h = held.get(paper)
    if (!h?.face) continue
    h.face.dispose?.()
    h.face = null
  }
}
/** Ask every face under `root` again at `res` where it was asked smaller, in place of the one there. */
export function refaceAt(root: ParentNode, res: PhotoSize) {
  for (const paper of papersIn(root)) {
    const h = held.get(paper)
    if (!h || h.res >= res) continue
    h.face?.dispose?.()
    h.face?.remove()
    h.res = res
    h.face = h.ask(res)
    if (h.face) paper.append(h.face)
  }
}

export interface RenderOptions {
  photosById: PhotosById
  res?: PhotoSize
  folios?: boolean
  /** Given, each page is this face inside its paper: no slots, texts, caption, master items or folios. */
  face?: FaceOf | undefined
}

// .ps-pb-spread — the two-page box. Width 100% of its container; height from aspect-ratio.
export function renderSpread(book: Book, spreadIndex: number, opts: RenderOptions): HTMLElement {
  return spreadEl(book, spreadIndex, opts, ["L", "R"])
}

// `sides`: the pages a face is asked for (one when a page shows only its own half).
function spreadEl(book: Book, spreadIndex: number, { photosById, res = 640, folios = true, face }: RenderOptions, sides: ("L" | "R")[]): HTMLElement {
  const sp = book.spreads.at(spreadIndex)
  const { pw, ph, k: k2 } = geom(book)
  const root = el("div", "ps-pb-spread", `aspect-ratio:${2 * pw}/${ph}`)
  if (sp) {
    root.dataset.spread = sp.id
    root.dataset.layout = sp.layout
    root.dataset.cls = sp.cls
  }
  // the book's own paper colour, and its type in the kit's tone on a dark one (`SpreadPaper`'s `paperTypeVars`)
  if (sp?.ground) {
    root.dataset.ground = sp.ground
    root.style.setProperty("--page", sp.ground)
    for (const [k, v] of Object.entries(paperTypeVars(sp.ground))) root.style.setProperty(k, v)
  }
  const papers = { L: el("div", "ps-pb-paper ps-pb-paper-l"), R: el("div", "ps-pb-paper ps-pb-paper-r") }
  root.append(papers.L, papers.R)
  if (face) for (const side of sides) holdFace(papers[side], side, res, (r) => face(book, spreadIndex + 1, side, r))
  // a face draws the page; a spread not there (a book not opened yet) is the paper alone
  if (face || !sp) {
    root.append(el("div", "ps-pb-gutter"))
    return root
  }
  // the master's items under everything Design laid (Designer spec rd-demo-1 4.6)
  for (const it of sp.items ?? []) root.append(itemEl(it))
  const texts = sp.texts ?? []
  const textsAt = (n: number) => {
    for (const t of texts) if (t.under === n || (n === sp.slots.length && t.under > n)) root.append(textEl(t))
  }
  sp.slots.forEach((s, n) => {
    textsAt(n)
    // a frame with no photo is not drawn: the paper as it prints (Designer spec rd-demo-1 4.6)
    if (s.photoId) root.append(slotEl(s, need(photosById[s.photoId]), s.photoId, res))
  })
  textsAt(sp.slots.length)
  if (sp.caption) {
    const c = el("div", "ps-pb-caption" + (sp.caption.alignEnd ? " is-end" : "") + (sp.caption.under ? "" : " is-foot"), `left:${pct(sp.caption.x)};top:${pct(sp.caption.y)};width:${pct(sp.caption.w)};font-size:${(CAP_SIZE / k2).toFixed(3)}cqw`)
    c.textContent = sp.caption.text
    root.append(c)
  }
  if (folios && !sp.items) {
    const [Lm, Rm] = sp.layout === "spread" ? ["bleed", "bleed"] : sp.layout.includes("|") ? sp.layout.split("|") : ["x", "x"]
    const fs = `font-size:${(1.25 / k2).toFixed(3)}cqw`
    if (Lm !== "bleed" && Lm !== "tall") root.append(Object.assign(el("div", "ps-pb-folio ps-pb-folio-l", fs), { textContent: String(spreadIndex * 2 + 1) }))
    if (Rm !== "bleed" && Rm !== "tall") root.append(Object.assign(el("div", "ps-pb-folio ps-pb-folio-r", fs), { textContent: String(spreadIndex * 2 + 2) }))
  }
  root.append(el("div", "ps-pb-gutter"))
  return root
}

// .ps-pb-page — one page of a spread, clipped. pageIndex 0 is the left page of the first spread.
export function renderPage(book: Book, pageIndex: number, opts: RenderOptions): HTMLElement {
  const { pw, ph } = geom(book)
  const side = pageIndex % 2
  const root = el("div", "ps-pb-page ps-pb-page-" + (side ? "r" : "l"), `aspect-ratio:${pw}/${ph}`)
  const inner = spreadEl(book, Math.floor(pageIndex / 2), opts, [side ? "R" : "L"])
  inner.style.width = "200%"
  inner.style.marginLeft = side ? "-100%" : "0"
  root.append(inner)
  return root
}

// Rough advance widths (em) of the display grotesque at weight 800 with −0.04em tracking.
function emWidth(str: string): number {
  let w = 0
  for (const ch of str) {
    if (ch === " ") w += 0.24
    else if ("iljI.,:;'’!|".includes(ch)) w += 0.3
    else if ("ftr-".includes(ch)) w += 0.42
    else if ("mwMW".includes(ch)) w += 0.92
    else if (ch >= "A" && ch <= "Z") w += 0.7
    else if (ch >= "0" && ch <= "9") w += 0.62
    else w += 0.6
    w -= 0.04
  }
  return w
}
const WEAK_END = new Set(["a", "an", "the", "in", "on", "of", "to", "and", "with", "at", "for", "by", "from"])
interface TitleFit {
  lines: string[]
  size: number
  q: number
}
// Break a title into lines by sense and size it to the longest line.
// boxW and boxH are the room for the title, in cqw of the cover. Returns { lines, size } with size in cqw.
function setTitle(title: string, boxW: number, boxH: number, { maxSize = 26, leading = 0.9 } = {}): TitleFit {
  const words = title.split(/\s+/).filter(Boolean).slice(0, 9)
  let bestFit: TitleFit | null = null
  const cuts = 1 << Math.max(0, words.length - 1)
  for (let mask = 0; mask < cuts; mask++) {
    const lines: string[] = []
    let cur = need(words[0])
    for (const [j, word] of words.slice(1).entries()) {
      if (mask & (1 << j)) {
        lines.push(cur)
        cur = word
      } else cur += " " + word
    }
    lines.push(cur)
    if (lines.length > 4) continue
    const widest = Math.max(...lines.map(emWidth))
    const size = Math.min(maxSize, boxW / widest, boxH / (lines.length * leading))
    let q = size
    for (const line of lines.slice(0, -1)) {
      const lastWord = (line.split(" ").pop() ?? "").toLowerCase().replace(/[^a-z]/g, "")
      if (WEAK_END.has(lastWord)) q *= 0.72 // do not leave "in", "the", "of" hanging at a line end
      if (/[,:;]$/.test(line)) q *= 1.06 // a comma is a natural place to turn
    }
    const narrowest = Math.min(...lines.map(emWidth))
    q *= 0.86 + 0.14 * (narrowest / widest) // even lines look set, not broken
    if (!bestFit || q > bestFit.q) bestFit = { lines, size, q }
  }
  return bestFit as TitleFit
}

export type CoverFace = "front" | "spine" | "back"
// .ps-pb-cover — front, spine or back of the closed book.
export function renderCover(book: Book, { photosById, face = "front", res = 640 }: { photosById: PhotosById; face?: CoverFace; res?: PhotoSize }): HTMLElement {
  const { pw, ph } = geom(book)
  const c = book.cover
  const photo = photosById[c.photoId]
  const sw = spineWidthCm(book)
  // how far down the spine the title runs (% of its height): the scrim behind the type ends just below it
  const spineType = Math.min(c.design === "D" ? 60 : 72, c.title.length * 0.7 * 46 * (sw / ph)) + 6
  const root = el("div", `ps-pb-cover ps-pb-cover-${c.design} ps-pb-face-${face}`, `aspect-ratio:${face === "spine" ? sw : pw}/${ph};--spine-type:${spineType.toFixed(1)}%;--cloth:${c.color};--stamp:${c.ink};--on-photo:${c.onPhoto === "ink" ? "#121311" : "#fff"};--on-spine:${c.onSpine === "ink" ? "#121311" : "#fff"};--spine-dim:${c.onSpine === "ink" ? 1.06 : 0.8};--weave:${luminance(c.color) > 0.3 ? 0.012 : 0.035}`)
  root.dataset.design = c.design
  root.dataset.face = face
  const wrap = c.design === "A" || c.design === "D"
  // the photograph, in its area (`into`: the front, design B's plate, design D's top, a wrapped spine's holder), which
  // holds the photo's colour until the picture arrives and keeps it when it does not; the title is drawn at once
  // (Designer Spec rd-demo-book-1 5). A cover whose photo has no colour and fails to load is drawn in the book's
  // colour (the cover's own `--cloth` ground): the image goes, and with it design B's plate (spec rd-shelf 4.6)
  const img = (into: HTMLElement, cls: string, pos: string) => {
    const pic = need(photo)
    const i = el("img", cls) as HTMLImageElement
    i.alt = ""
    i.draggable = false
    i.decoding = "async"
    if (pos) i.style.objectPosition = pos
    arrive(i, {
      ground: into,
      colour: colourOf(pic),
      src: photoUrl(pic, res),
      late: pic.late,
      forced: pic.failed,
      lost: () => (into.classList.contains("ps-pb-cover-plate") ? into : i).remove(),
    })
  }
  const titleLen = c.title.length
  // a title that already says the year does not get it printed again underneath
  const yearText = c.year && String(c.title).includes(String(c.year)) ? "" : String(c.year)

  if (face === "front") {
    if (c.design === "A") {
      const pic = need(photo)
      img(root, "ps-pb-cover-photo", `${pic.focus.x * 100}% ${pic.focus.y * 100}%`)
      const t = el("div", "ps-pb-cover-title")
      t.textContent = c.title
      const y = el("div", "ps-pb-cover-year")
      y.textContent = yearText
      if (c.scrim) root.append(el("div", "ps-pb-cover-scrim" + (c.titleAt === "top" ? " is-top" : "")))
      const box = el("div", "ps-pb-cover-low" + (c.titleAt === "top" ? " is-top" : ""))
      box.append(t, y)
      root.append(box)
    } else if (c.design === "B") {
      const pic = need(photo)
      const plate = el("div", "ps-pb-cover-plate", `aspect-ratio:${pic.ratio}`)
      plate.style.width = `min(${pic.ratio < 1 ? 46 : 62}cqw, ${(54 * pic.ratio).toFixed(1)}cqh)`
      img(plate, "", "")
      const t = el("div", "ps-pb-cover-title")
      t.textContent = c.title
      t.style.fontSize = `${Math.max(4.8, Math.min(8.6, 150 / Math.max(10, titleLen))).toFixed(2)}cqw`
      const y = el("div", "ps-pb-cover-year")
      y.textContent = yearText
      const inner = el("div", "ps-pb-cover-in")
      inner.append(plate, t, y)
      root.append(inner)
    } else if (c.design === "C") {
      const t = el("div", "ps-pb-cover-title")
      // the title is the design: as large as the cover allows, set on the margin grid, low left
      const fit = setTitle(c.title, 81, (62 * ph) / pw)
      const lines = fit.lines
      t.style.fontSize = `${fit.size.toFixed(2)}cqw`
      for (const l of lines) {
        const line = el("span")
        line.textContent = l
        t.append(line)
      }
      const y = el("div", "ps-pb-cover-year")
      y.textContent = yearText
      const inner = el("div", "ps-pb-cover-in")
      inner.append(t, y)
      root.append(inner)
    } else {
      const top = el("div", "ps-pb-cover-top")
      const pic = need(photo)
      img(top, "ps-pb-cover-photo", `${pic.focus.x * 100}% ${pic.focus.y * 100}%`)
      const band = el("div", "ps-pb-cover-band")
      const t = el("div", "ps-pb-cover-title")
      t.textContent = c.title
      // a tall cover is narrow, so its band title is set a little larger against the width
      t.style.fontSize = `${Math.min(5.2 * Math.max(1, (ph / pw) * 0.92), 62 / (emWidth(c.title) * 0.92)).toFixed(2)}cqw`
      const y = el("div", "ps-pb-cover-year")
      y.textContent = yearText
      band.append(t, y)
      root.append(top, band)
    }
  } else if (face === "spine") {
    if (wrap) {
      const holder = el("div", "ps-pb-spine-photo")
      // the slice just left of the front cover, as if the photograph wrapped round
      img(holder, "", "4% 50%")
      root.append(holder)
      if (c.design === "D") root.append(el("div", "ps-pb-spine-band"))
    }
    const t = el("div", "ps-pb-spine-title")
    t.textContent = c.title
    // fit along the spine height (cqh) and across its width (cqw)
    t.style.fontSize = `min(${wrap ? 46 : 50}cqw, ${(wrap && c.design === "D" ? 58 : 70) / (titleLen * 0.56)}cqh)`
    const y = el("div", "ps-pb-spine-year")
    y.textContent = yearText
    root.append(t, y)
  } else {
    if (c.design === "D") root.append(el("div", "ps-pb-cover-band"))
    // the maker's mark on the back: one dot, the dot of the Polka logo
    const mark = el("div", "ps-pb-cover-mark")
    mark.append(el("i", "ps-pb-dot"))
    root.append(mark)
  }
  if (!wrap) root.prepend(el("div", "ps-pb-cloth"))
  return root
}

export { geom as _geom, LABELS }

/* ───────────────────────── small utilities ───────────────────────── */

const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"]
// "2026-06 Lofoten" → { title: "Lofoten, June 2026", year: 2026 }; "Lofoten" → { title: "Lofoten", year: null }
export function guessTitle(folderName: string | null | undefined): { title: string; year: number | null } {
  const name = String(folderName || "")
    .replace(/[_]+/g, " ")
    .trim()
  const m = name.match(/^(\d{4})(?:[-.\s](\d{1,2}))?(?:[-.\s]\d{1,2})?[\s\-–—]*(.*)$/)
  if (!m) return { title: name || "Untitled", year: null }
  const year = Number(m[1])
  const month = m[2] ? MONTHS[+m[2] - 1] : null
  const place = (m[3] ?? "").trim()
  if (!place) return { title: month ? `${month} ${year}` : String(year), year }
  return { title: month ? `${place}, ${month} ${year}` : `${place}, ${year}`, year }
}
