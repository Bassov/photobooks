import type { Frame } from "../book/types"
import type { TurnCorner } from "./turn"

/* Design's own types and pure tables (rd-prod-w3 §3 KD1): what the parts of `design/` share, with no sample data
   behind them. Fractions of the spread (x, y from its top-left corner) unless a name says millimetres; a part that
   measures in millimetres takes the spread's size (`spreadMm`). The demo's modules re-export the ones they used to
   define. */

// ── the spread ────────────────────────────────────────────────────────────────────────────────────────────────

/** A spread's size in millimetres. */
export interface SpreadMm {
  readonly w: number
  readonly h: number
}

/** The spread a part measures on when it is not told: the kit's 560 × 210 mm (`demo/spreads.ts` `SPREAD_MM`). */
export const DEFAULT_SPREAD_MM = { w: 560, h: 210 } as const

/** A frame's photo: its file, its words and where it is anchored in the frame (as `book/demo/book.ts` `Photo`). */
export interface DesignPhoto {
  id: string
  src: string
  alt: string
  /** Where the photo is anchored in its frame, as fractions (the engine's `focus`). */
  focus: { x: number; y: number }
  /** The file is no longer in the book's folder (hand-off 4.8): its frame keeps its place with the triangle. */
  missing?: boolean
}

/** A frame on the spread: a photo, an empty frame, or text set in its lines. */
export interface DesignFrame extends Frame {
  id: string
  kind: "photo" | "empty" | "text"
  photo?: DesignPhoto
  /** A text frame's lines as the frame breaks them; only whole lines are drawn. */
  lines?: readonly string[]
  /** A text frame's style (D16): `title` when not named, `body` for the frames the Text tool makes. */
  textStyle?: "title" | "body" | "caption"
  /** A text frame's alignment (D17): left when not named. */
  align?: "left" | "center" | "right"
  /** The photo frame its live parts speak of (D17, `From photo`) and what they say (`demo/typing.ts` `liveValues`). */
  from?: string
  values?: Readonly<Partial<Record<string, string>>>
}

/** Something the master adds to the spread (a running head, a page number), drawn behind the photographs
 *  (rd-prod-w4 KM4: moved from `demo/spreads.ts`, which re-exports it). */
export interface MasterItemData {
  id: string
  kind: "head" | "number"
  /** The anchor: the left edge (or the right edge with `side: "r"`), and the item's middle line. */
  x: number
  y: number
  side: "l" | "r"
  text: string
  /** The tag beside it: `A`, or spelled out (`from master A`). */
  tag: string
  /** Changed on this spread (rd-masters M13): the tag's `changed` look. */
  changed?: boolean
}

/** The layout grid of a page pair, in millimetres. */
export interface DesignGrid {
  cols: number
  rows: number
  gutter: number
  rowGap: number
  margins: { top: number; bottom: number; inside: number; outside: number }
}

/** A guide (Designer spec rd-design 3 `GuideLine`, 4.10): `v` stands upright at `at` of the spread's width, `h` lies
 *  across at `at` of its height. A master's guide is `locked`: it does not move on the spread. */
export interface DesignGuide {
  id: string
  axis: "v" | "h"
  at: number
  locked?: boolean
}

/** Left edge of a page's column, top of its row, and their spans (kit.js `colX`, `rowY`, `spanW`, `spanH`), as
 *  fractions of a spread `spreadMm` large. */
export function gridOf(g: DesignGrid, spreadMm: SpreadMm = DEFAULT_SPREAD_MM) {
  const { top, bottom, inside, outside } = g.margins
  const pageW = spreadMm.w / 2 - inside - outside
  const pageH = spreadMm.h - top - bottom
  const colW = (pageW - (g.cols - 1) * g.gutter) / g.cols
  const rowH = (pageH - (g.rows - 1) * g.rowGap) / g.rows
  const fx = (mm: number) => mm / spreadMm.w
  const fy = (mm: number) => mm / spreadMm.h
  return {
    /** The margin box of a page (0 left, 1 right). */
    box: (side: 0 | 1): Frame => ({
      x: fx(side ? spreadMm.w / 2 + inside : outside),
      y: fy(top),
      w: fx(pageW),
      h: fy(pageH),
    }),
    colX: (side: 0 | 1, k: number) => fx((side ? spreadMm.w / 2 + inside : outside) + k * (colW + g.gutter)),
    rowY: (r: number) => fy(top + r * (rowH + g.rowGap)),
    spanW: (n: number) => fx(n * colW + (n - 1) * g.gutter),
    spanH: (n: number) => fy(n * rowH + (n - 1) * g.rowGap),
    colW: fx(colW),
    rowH: fy(rowH),
    gutter: fx(g.gutter),
    rowGap: fy(g.rowGap),
  }
}

// ── the bar, the tools, turns, photos ────────────────────────────────────────────────────────────────────────

/** The bar's view switches (`SpreadBar` keys). */
export type DesignView = "grid" | "guides" | "snap" | "rulers"

/** The bar's tools (Designer spec rd-design 4.0): `Select` `V`, `Frame` `F`, `Text` `T`. */
export type DesignTool = "select" | "frame" | "text"

/** A tool's key, lower case (the bar's tooltips). */
export const TOOL_KEYS: Readonly<Record<string, DesignTool>> = { v: "select", f: "frame", t: "text" }

/** The pointer's picture beside a corner of a frame (its id). */
export interface TurnPointer {
  id: string
  corner: TurnCorner
}

/** Frames turned, by id: degrees clockwise about the frame's middle. */
export type Angles = Readonly<Record<string, number>>

/** A frame's angle; 0 when it is not turned. */
export const angleOf = (angles: Angles, id: string) => angles[id] ?? 0

/** The box around frames (the moved selection's, for the snap; the group's box). */
export function boundsOf(frames: readonly Frame[]): Frame {
  const l = Math.min(...frames.map((f) => f.x))
  const t = Math.min(...frames.map((f) => f.y))
  const r = Math.max(...frames.map((f) => f.x + f.w))
  const b = Math.max(...frames.map((f) => f.y + f.h))
  return { x: l, y: t, w: r - l, h: b - t }
}

/** How a photo sits in its frame (the Photo section's `Fill` / `Fit`, rd-design 4.7): it covers the frame, or the
 *  whole photo shows inside it. */
export type PhotoFit = "fill" | "fit"

// ── selection and handles ────────────────────────────────────────────────────────────────────────────────────

/** The ids of the selected frames, in the order they were picked. */
export type Selection = readonly string[]

/** The eight handles: corners and the middles of the sides, where on the frame (0, 0.5, 1) and the sizing cursor. */
export const HANDLES = [
  { id: "nw", fx: 0, fy: 0, cursor: "nwse-resize" },
  { id: "n", fx: 0.5, fy: 0, cursor: "ns-resize" },
  { id: "ne", fx: 1, fy: 0, cursor: "nesw-resize" },
  { id: "w", fx: 0, fy: 0.5, cursor: "ew-resize" },
  { id: "e", fx: 1, fy: 0.5, cursor: "ew-resize" },
  { id: "sw", fx: 0, fy: 1, cursor: "nesw-resize" },
  { id: "s", fx: 0.5, fy: 1, cursor: "ns-resize" },
  { id: "se", fx: 1, fy: 1, cursor: "nwse-resize" },
] as const

export type HandleId = (typeof HANDLES)[number]["id"]

/** A small frame's numbers, screen px at every zoom (Designer spec rd-masters-1 3.1; Studio kit.js `SMALL`). `side`:
 *  a side shorter than this is short (three 12 px handles with a handle's width of line between them). `out`: a
 *  handle of a small frame stands this far outside the frame's edge, so its surface begins where the 2 px line
 *  ends. `hit`: a handle's hit square, always whole. `lock`: from a small locked frame's edge to its lock (D6). */
export const SMALL = { side: 48, out: 6.5, hit: 15, lock: 8 } as const

/** Which handles a selected frame shows: `line` both sides long, the eight on the line; `sides` one side short,
 *  four in the middles of the sides, outside the line; `corners` both short, four at the corners, outside it. */
export type HandleMode = "line" | "sides" | "corners"

/** A handle of a set: its place on the frame's box (fractions), how many screen px its centre stands off that
 *  place, in the box's own axes, and its sizing cursor. */
export interface HandleAt {
  id: HandleId
  fx: number
  fy: number
  dx: number
  dy: number
  cursor: string
}

const cursorOf = (id: HandleId) => HANDLES.find((h) => h.id === id)?.cursor ?? "default"
const off = (id: HandleId, fx: number, fy: number, dx: number, dy: number): HandleAt => ({
  id,
  fx,
  fy,
  dx,
  dy,
  cursor: cursorOf(id),
})
const O = SMALL.out

/** The three sets (rd-masters-1 3.1): `line` is `HANDLES` in their order; `sides` `n e s w`; `corners` `nw ne se sw`. */
export const HANDLE_SETS: Readonly<Record<HandleMode, readonly HandleAt[]>> = {
  line: HANDLES.map(({ id, fx, fy }) => off(id, fx, fy, 0, 0)),
  sides: [off("n", 0.5, 0, 0, -O), off("e", 1, 0.5, O, 0), off("s", 0.5, 1, 0, O), off("w", 0, 0.5, -O, 0)],
  corners: [off("nw", 0, 0, -O, -O), off("ne", 1, 0, O, -O), off("se", 1, 1, O, O), off("sw", 0, 1, -O, O)],
}

/** The set of a box `w` × `h` px on the screen (a turned frame's own width and height). A side is long at 48 px or
 *  more, compared as it is: 47.99 is short. */
export function handleSet(w: number, h: number): { mode: HandleMode; at: readonly HandleAt[] } {
  const long = (v: number) => v >= SMALL.side
  const mode: HandleMode = long(w) && long(h) ? "line" : long(w) || long(h) ? "sides" : "corners"
  return { mode, at: HANDLE_SETS[mode] }
}

// ── snap ─────────────────────────────────────────────────────────────────────────────────────────────────────

/** How far the upright line runs past the page's margin box, above and below, as a share of the spread's height
 *  (kit.js `snap(…, G.my - 0.02, 1 - G.my + 0.02)`): 344 px at Fit with the 174 mm margin box. */
export const LINE_PAST = 0.02

/** What an edge catches, in order at the same distance. */
export type SnapKind = "guide" | "margin" | "column" | "row" | "frame edge" | "page middle"

/** A place an edge can catch, along its axis (a fraction of the spread's width or height), with its line's label. */
export interface SnapTarget {
  at: number
  kind: SnapKind
  label: string
}

/** The part of the moved box that caught: its left or right edge or middle across; its top or bottom edge or
 *  middle down. */
export type SnapEdge = "l" | "r" | "m" | "t" | "b" | "c"

interface CaughtBase {
  label: string
  edge: SnapEdge
  /** The frame whose edge caught (one frame moved or sized), so its line is left open there. */
  frame?: string | undefined
}

/** The snap line as it stands, in fractions of the spread: upright at `x` from `y0` to `y1`, or lying at `y` from
 *  `x0` to `x1`; its label, and the frame and edge that caught. */
export type Caught =
  | (CaughtBase & { axis: "v"; x: number; y0: number; y1: number })
  | (CaughtBase & { axis: "h"; y: number; x0: number; x1: number })

/** Equal gaps (`37` 3.2), in fractions of the spread: the two gaps (left to right) measured at `y`, the frames'
 *  lowest edge `under` (the label stands 8 px below it, under the first gap) and the label. */
export interface EqualGaps {
  gaps: readonly [readonly [number, number], readonly [number, number]]
  y: number
  under: number
  label: string
}

/** What the snap draws while a frame is held: a line an axis at most and the equal gaps. */
export interface SnapState {
  lines: readonly Caught[]
  gaps: EqualGaps | null
}

/** The lying line's label stands at its left end when this much table (screen px) is there, else at its right end
 *  (Designer spec rd-design 4.5). */
export const LABEL_ROOM_PX = 60

/** The upright snap line for a target: the height of its page's margin box (of `spread`'s grid on a spread
 *  `spreadMm` large) and `LINE_PAST` beyond. */
export function lineOf(
  spread: { readonly grid: DesignGrid },
  target: SnapTarget,
  edge: SnapEdge,
  frame?: string,
  spreadMm: SpreadMm = DEFAULT_SPREAD_MM,
): Caught {
  const box = gridOf(spread.grid, spreadMm).box(target.at < 0.5 ? 0 : 1)
  return { axis: "v", x: target.at, y0: box.y - LINE_PAST, y1: box.y + box.h + LINE_PAST, label: target.label, edge, frame }
}

/** The lying snap line for a target: from the caught box's far end to its page's nearer edge (the page is the one
 *  the box's middle stands on). */
export function lyingLineOf(target: SnapTarget, box: Frame, edge: SnapEdge, frame?: string): Caught {
  const left = box.x + box.w / 2 < 0.5 ? 0 : 0.5
  const right = left + 0.5
  const toLeft = box.x - left <= right - (box.x + box.w)
  const [x0, x1] = toLeft ? [left, box.x + box.w] : [box.x, right]
  return { axis: "h", y: target.at, x0, x1, label: target.label, edge, frame }
}

// ── rulers ───────────────────────────────────────────────────────────────────────────────────────────────────

/** The rulers' width (Studio kit.css `.k-ruler`). */
export const RULER_PX = 22

/** A tick of a ruler: where it stands (px along the ruler), how far it reaches from the ruler's outer edge (6 every
 *  50 mm, 14 every 10 mm, 18 every 5 mm; it ends on the inner edge, 22) and the figure of a long one. */
export interface Tick {
  p: number
  from: number
  figure?: number
}

/** The ticks of a ruler `len` px long whose millimetre 0 stands at `off` px, `px` screen px a millimetre (Studio
 *  kit.js `rulers` `ticks`: every 5 mm, a figure every 50 mm; negative millimetres before the spread). */
export function ticks(len: number, off: number, px: number): Tick[] {
  const out: Tick[] = []
  if (!(px > 0)) return out
  for (let m = Math.ceil(-off / px / 5) * 5; m * px + off <= len; m += 5) {
    const long = m % 50 === 0
    out.push({ p: off + m * px, from: long ? 6 : m % 10 === 0 ? 14 : 18, ...(long ? { figure: m } : {}) })
  }
  return out
}

/** A press on the table that may become a drag: a frame, a handle or the marquee. */
export type Grab =
  | { frame: string; shift: boolean; alt?: boolean }
  | { handle: HandleId }
  | { marquee: true; shift: boolean }

/** A press on a guide or pulled out of a ruler. */
export type GuideGrab = { guide: string } | { ruler: DesignGuide["axis"] }

/** Where the turn pointer stands: the frame, its corner and the picture. */
export interface TurnPlace {
  id: string
  corner: TurnCorner
  image: number
}

/** A press on a text frame: the click count and Shift. */
export interface TextPress {
  count: number
  shift: boolean
}

/** A number as the status line says it: one decimal when it is not whole, minus as U+2212. */
export function mmText(mm: number): string {
  const v = Math.round(mm * 10) / 10
  const s = String(Math.abs(v))
  return v < 0 ? `−${s}` : s
}
