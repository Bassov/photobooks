import { type DesignGuide, SPREAD_MM } from "./spreads"

/* Rulers and guides in Design (Designer spec rd-design 3 `Rulers`, `GuideLine`; 4.10 Guides; Studio kit.js `rulers`,
   `guides`, screen `06b`). Pure: fractions of the spread as `demo/spreads.ts` keeps them; `useGuides` turns the
   pointer into these and `Rulers` draws the ticks. */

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

/** A number as the status line says it: one decimal when it is not whole, minus as U+2212. */
export function mmText(mm: number): string {
  const v = Math.round(mm * 10) / 10
  const s = String(Math.abs(v))
  return v < 0 ? `−${s}` : s
}

/** What the status line says of a guide in hand (rd-frame's sentence, `06b`): an upright guide is measured from its
 *  page's left edge and names the page; a lying one from the spread's top. */
export function guideWords(g: Pick<DesignGuide, "axis" | "at">): { lead: string; mm: string; tail: string } {
  if (g.axis === "h") return { lead: "Horizontal guide at ", mm: `${mmText(g.at * SPREAD_MM.h)} mm`, tail: "" }
  const left = g.at < 0.5
  const mm = g.at * SPREAD_MM.w - (left ? 0 : SPREAD_MM.w / 2)
  return { lead: "Vertical guide at ", mm: `${mmText(mm)} mm`, tail: ` on the ${left ? "left" : "right"} page` }
}

/** A box on the screen. */
export interface Box {
  left: number
  top: number
  right: number
  bottom: number
}

const inside = (b: Box, x: number, y: number) => x >= b.left && x < b.right && y >= b.top && y < b.bottom

/** Whether a guide let go at `x`, `y` (client px) is gone: over its own ruler (an upright guide's is the left one,
 *  a lying guide's the top one) or outside the table (spec 4.10). */
export function dropsGuide(x: number, y: number, table: Box, ruler: Box | null): boolean {
  return !inside(table, x, y) || (ruler !== null && inside(ruler, x, y))
}

/** Where on the spread (a fraction of its width or height) a pointer at `x`, `y` stands for a guide on `axis`. */
export function guideAt(axis: DesignGuide["axis"], x: number, y: number, paper: Box): number {
  return axis === "v" ? (x - paper.left) / (paper.right - paper.left) : (y - paper.top) / (paper.bottom - paper.top)
}
