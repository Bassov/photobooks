import { mmText } from "../types"
import { type DesignGuide, SPREAD_MM } from "./spreads"

/* Rulers and guides in Design (Designer spec rd-design 3 `Rulers`, `GuideLine`; 4.10 Guides; Studio kit.js `rulers`,
   `guides`, screen `06b`). Pure: fractions of the spread as `demo/spreads.ts` keeps them; `useGuides` turns the
   pointer into these and `Rulers` draws the ticks. The rulers' width, their ticks and `mmText` live in
   `design/types.ts` (rd-prod-w3 KD1). */

export { mmText, RULER_PX, type Tick, ticks } from "../types"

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
