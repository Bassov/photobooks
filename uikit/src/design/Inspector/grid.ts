import type { DesignGrid } from "../types"

/* The Spread panel's Grid and Background numbers (Designer spec rd-design 3 rows GridSection, BackgroundSection;
   4.7; Studio `_insp.js` `spread`). Pure (rd-prod-w3 §3 KD5): no sample data; the sample's grids, the panel's state
   and its steps stay in `design/demo/spreadPanel.ts`, which re-exports these. */

/** A number of the Grid section. */
export type GridKey = "cols" | "rows" | "gutter" | "rowGap" | "top" | "bottom" | "inside" | "outside"

/** Where the Grid section's numbers come from. */
export type GridSource = "master" | "custom"

const MARGINS = ["top", "bottom", "inside", "outside"] as const

/** Whether the key is one of the four margins. */
export const isMargin = (k: GridKey): k is (typeof MARGINS)[number] => (MARGINS as readonly string[]).includes(k)

/** A grid number. */
export function gridValue(g: DesignGrid, k: GridKey): number {
  return isMargin(k) ? g.margins[k] : g[k]
}

/** Each number's range (spec 4.7, Designer decision): Columns and Rows 1–12, Gutter and Row gap 0–50 mm, margins
 *  0–100 mm. */
export const GRID_RANGES: Readonly<Record<GridKey, { min: number; max: number }>> = {
  cols: { min: 1, max: 12 },
  rows: { min: 1, max: 12 },
  gutter: { min: 0, max: 50 },
  rowGap: { min: 0, max: 50 },
  top: { min: 0, max: 100 },
  bottom: { min: 0, max: 100 },
  inside: { min: 0, max: 100 },
  outside: { min: 0, max: 100 },
}

/** A typed number into its range: counts whole, millimetres to one decimal; the nearest allowed one on leaving. */
export function clampGrid(k: GridKey, v: number): number {
  const { min, max } = GRID_RANGES[k]
  const step = k === "cols" || k === "rows" ? 1 : 10
  const r = Math.round(v * step) / step
  return Math.min(max, Math.max(min, r))
}

/** The background swatches (Studio kit.js `swatches`): paper white to near black. */
export const BACKGROUNDS: readonly { color: string; name: string }[] = [
  { color: "#ffffff", name: "White" },
  { color: "#f2ecdf", name: "Cream" },
  { color: "#d9d9d5", name: "Light grey" },
  { color: "#8e908b", name: "Grey" },
  { color: "#3a3a38", name: "Charcoal" },
  { color: "#111111", name: "Black" },
]
