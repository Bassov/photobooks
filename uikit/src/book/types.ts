/* The book parts' own types (rd-prod-w2 §3 K3): what the kit's whole book and its spreads take by props, with no
   sample data behind them. The demo's modules re-export the ones they used to define. */

/** A frame of a layout: fractions of the spread (x, y from its top-left corner). */
export interface Frame {
  x: number
  y: number
  w: number
  h: number
}

/** A layout: its id, its name and its frames. */
export interface Layout {
  id: string
  name: string
  frames: readonly Frame[]
}

/** A page of a spread: the left or the right one. */
export type PageSide = "L" | "R"

/** Where a gap of the whole book lands what is carried: the spread index the new spread takes (`at`), the line's
 *  box in the grid's parent (px) and the cells beside it in its row (grid children; `null` at a row's end). */
export interface Gap {
  at: number
  left: number
  top: number
  height: number
  l: number | null
  r: number | null
}

/** One cell of the whole book (`Plan`): the cover, an endpaper or a spread, in reading order. */
export interface PlanCell {
  /** The key a spread keeps while others come and go (focus, the close-up's glide, the menu). */
  key: number
  kind: "cover" | "endpaper" | "spread"
  /** The label's first words: `Cover`, `Endpaper`, `7–8`, `Back cover`. */
  label: string
  /** How many pages the cell holds: a cover or a single page 1, an endpaper or a pair 2. */
  pages: 1 | 2
  /** A one-page cell's half of the row: the front cover is the right one, the back cover the left one. */
  side?: "left" | "right"
  /** The spread's empty photo frames (`1 empty`). */
  empty?: number
  /** The spread's frames whose files are missing (`1 missing`). */
  missing?: number
  /** The spread's master, by id; null: none. */
  master?: string | null
}
