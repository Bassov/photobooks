import type { Layout } from "../types"

/* What the Layouts sheet draws and what it calls (rd-prod-w2 §3 K6; rd-prod-w2-2 §3.1): values and callbacks, no
   hook. The kit's demo fills it with `demo/useSheet`; the product with its own. */

export type SheetTab = "all" | "mine"
export type SheetChip = "any" | "1" | "2" | "3" | "4+"

export const CHIPS: readonly SheetChip[] = ["any", "1", "2", "3", "4+"]
/** The six grounds of `Background` (Studio kit.js `swatches`), white first. */
export const BACKGROUNDS = ["#ffffff", "#f2ecdf", "#d9d9d5", "#8e908b", "#3a3a38", "#111111"] as const
/** Steppers of `Contact sheet`: 1 to 6 (Designer spec rd-book 4.6). */
export const GRID_MIN = 1
export const GRID_MAX = 6
/** Spacing in mm: the Studio's sliders stand at 60 % (18 mm) and 25 % (5 mm). */
export const MARGIN_MAX = 30
export const GAP_MAX = 20

/** A tile to flash: `id`, the template; `n` grows with each flash, so the same tile flashes again. */
export interface SheetFlash {
  id: string
  n: number
}

export interface Sheet {
  close: () => void
  tab: SheetTab
  setTab: (tab: SheetTab) => void
  chip: SheetChip
  setChip: (chip: SheetChip) => void
  /** The tiles of the tab, narrowed by the chip. */
  tiles: readonly Layout[]
  /** The tabs' counts (the chip does not narrow them). */
  counts: { all: number; mine: number }
  /** The chip's number of photos (`4+`: 4); null for `Any`. */
  photos: number | null
  /** No templates at all (not only none for the chip). */
  noTemplates: boolean
  /** The template whose menu is open, until it closes. */
  menuAt: string | null
  menuDone: () => void
  /** The template whose name is open for typing. */
  naming: string | null
  startNaming: (id: string) => void
  /** The name typed (null: kept as it was); the field goes. */
  rename: (id: string, name: string | null) => void
  duplicate: (id: string) => void
  remove: (id: string) => void
  save: () => void
  /** The template a second `Save as template` of its arrangement flashes (rd-prod-w2 P16b), or none. */
  flash?: SheetFlash | null
  /** The pressed tile, or none. */
  pressed: string | null
  /** The spread's own arrangement (the line of `Save as template` starts with it), or null. */
  custom: Layout | null
  keep: (id: string) => void
  /** A tile under the pointer, or no more. */
  hover: (id: string, on: boolean) => void
  applyContact: () => void
  cols: number
  rows: number
  setCols: (cols: number) => void
  setRows: (rows: number) => void
  margin: number
  gap: number
  setMargin: (mm: number) => void
  setGap: (mm: number) => void
  background: string
  setBackground: (colour: string) => void
  /** The page on the table is a single one (rd-prod-w2-2 §3.1): three tiles a row, a page's words. */
  page?: boolean
  /** Nothing to keep (no photo frame): `Save as template` is off. */
  saveOff?: boolean
}
