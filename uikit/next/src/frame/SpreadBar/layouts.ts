import type { LayoutSlot } from "../../ui/Toolbar/Toolbar"

/* The layouts for pages 7–8 as the Studio draws them (kit.js G, GRID, F; the Toolbars card's sample): a 560 × 210 mm
   spread, 6 × 4 cells a page inside 18 mm outer, 21 mm inner margins, 5 mm gutters. Sample data. */
const G = { mx: 18 / 560, mi: 21 / 560, my: 18 / 210, gx: 5 / 560, gy: 5 / 210 }
const colW = (0.5 - G.mx - G.mi - 5 * G.gx) / 6
const rowH = (1 - 2 * G.my - 3 * G.gy) / 4
const colX = (side: 0 | 1, k: number) => (side ? 0.5 + G.mi : G.mx) + k * (colW + G.gx)
const rowY = (r: number) => G.my + r * (rowH + G.gy)
const spanW = (n: number) => n * colW + (n - 1) * G.gx
const spanH = (n: number) => n * rowH + (n - 1) * G.gy
const slot = (side: 0 | 1, col: number, r: number, cols: number, rows: number): LayoutSlot => ({
  x: colX(side, col),
  y: rowY(r),
  w: spanW(cols),
  h: spanH(rows),
})

export const LAYOUTS = [
  {
    id: "hero-grid",
    label: "Hero + grid",
    slots: [slot(0, 2, 0, 4, 2), slot(0, 2, 2, 2, 2), slot(0, 4, 2, 2, 2), slot(1, 3, 0, 3, 4), slot(1, 0, 2, 2, 2)],
  },
  { id: "two-large", label: "Two large", slots: [slot(0, 0, 0, 6, 4), slot(1, 0, 0, 6, 4)] },
  {
    id: "four-bands",
    label: "Four bands",
    slots: [slot(0, 0, 0, 6, 2), slot(0, 0, 2, 6, 2), slot(1, 0, 0, 6, 2), slot(1, 0, 2, 6, 2)],
  },
] as const satisfies readonly { id: string; label: string; slots: readonly LayoutSlot[] }[]
