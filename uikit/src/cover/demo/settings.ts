/* Book settings' values in the kit (Designer spec rd-cover 4.7, Studio `12-book-settings.js`): the sample book at
   rest, the lists' words, the named sizes and their measures (C12), the pages' and numbers' rules (C13). The shop's
   line and warnings are `shops.ts`'s (C14). */

export type PageSizeId = "a6" | "a5" | "a4" | "a3" | "letter" | "square-20" | "square-30" | "custom"
export type Orientation = "portrait" | "landscape"
export type NumberPosition = "outer" | "centre" | "inner"
export type NumberFormat = "arabic" | "roman" | "roman-caps"
export type CoverMaterial = "printed" | "linen" | "leatherette"
export type Lamination = "matte" | "gloss" | "soft-touch"

export interface BookSettingsValue {
  size: PageSizeId
  orientation: Orientation
  /** The page's width and height in whole mm. */
  w: number
  h: number
  pages: number
  endpapers: boolean
  numbers: {
    show: boolean
    position: NumberPosition
    start: number
    format: NumberFormat
    skipFirst: boolean
  }
  /** A `Shop` id (`demo/shops.ts`). */
  shop: string
  material: CoverMaterial
  lamination: Lamination
  /** The book's bleed in mm: the shop's when it was picked (C14); a book can hold another (its warning). */
  bleed: number
}

/** The sample book at rest (`12`; hand-off rd-demo-book 4.8): Custom 280 × 210 mm landscape, 110 pages, endpapers,
 *  page numbers outer from 1, Generic (its 3 mm bleed), printed, matte. */
export const REST: BookSettingsValue = {
  size: "custom",
  orientation: "landscape",
  w: 280,
  h: 210,
  pages: 110,
  endpapers: true,
  numbers: { show: true, position: "outer", start: 1, format: "arabic", skipFirst: true },
  shop: "generic",
  bleed: 3,
  material: "printed",
  lamination: "matte",
}

/** A named size: its short and long sides in mm (whole mm, the way the book's W and H take them). `Custom` has
 *  none: it is whatever W × H hold. */
export interface PageSize {
  id: PageSizeId
  name: string
  mm?: readonly [short: number, long: number]
}

export const PAGE_SIZES: readonly PageSize[] = [
  { id: "a6", name: "A6", mm: [105, 148] },
  { id: "a5", name: "A5", mm: [148, 210] },
  { id: "a4", name: "A4", mm: [210, 297] },
  { id: "a3", name: "A3", mm: [297, 420] },
  { id: "letter", name: "Letter", mm: [216, 279] },
  { id: "square-20", name: "Square 20", mm: [200, 200] },
  { id: "square-30", name: "Square 30", mm: [300, 300] },
  { id: "custom", name: "Custom" },
]

/** W and H take whole mm in this range (spec 4.7); the line under a wrong number says so. */
export const SIDE = { least: 50, most: 500 } as const
export const SIDE_WRONG = `A page side is ${String(SIDE.least)} to ${String(SIDE.most)} mm`

export const sideIsGood = (n: number) => Number.isInteger(n) && n >= SIDE.least && n <= SIDE.most

/** mm as the top bar and the list write cm: one decimal, no trailing zero (297 → 29.7, 210 → 21). */
export const cm = (n: number) => String(Number((n / 10).toFixed(1)))

/** W and H of a named size in the book's turn: landscape long side first, portrait short side first. */
export function sidesOf(mm: readonly [number, number], orientation: Orientation): { w: number; h: number } {
  const [short, long] = mm
  return orientation === "landscape" ? { w: long, h: short } : { w: short, h: long }
}

/** A named size's measure in the list, written the way the book is turned (`29.7 × 21 cm` when landscape). */
export function measure(mm: readonly [number, number], orientation: Orientation) {
  const { w, h } = sidesOf(mm, orientation)
  return sizeWords(w, h)
}

/** The top bar's size words from the book's W × H (`28 × 21 cm`). */
export function sizeWords(w: number, h: number) {
  return `${cm(w)} × ${cm(h)} cm`
}

export const ORIENTATIONS: readonly { id: Orientation; label: string }[] = [
  { id: "portrait", label: "Portrait" },
  { id: "landscape", label: "Landscape" },
]

export const POSITIONS: readonly { id: NumberPosition; label: string }[] = [
  { id: "outer", label: "Outer" },
  { id: "centre", label: "Centre" },
  { id: "inner", label: "Inner" },
]

export const FORMATS: readonly { id: NumberFormat; label: string }[] = [
  { id: "arabic", label: "1 2 3" },
  { id: "roman", label: "i ii iii" },
  { id: "roman-caps", label: "I II III" },
]

export const MATERIALS: readonly { id: CoverMaterial; name: string }[] = [
  { id: "printed", name: "Printed" },
  { id: "linen", name: "Linen" },
  { id: "leatherette", name: "Leatherette" },
]

export const LAMINATIONS: readonly { id: Lamination; name: string }[] = [
  { id: "matte", name: "Matte" },
  { id: "gloss", name: "Gloss" },
  { id: "soft-touch", name: "Soft touch" },
]

/** The stepper's ends whatever the shop (spec 4.7, map K). */
export const PAGES = { least: 20, most: 120, step: 2 } as const

/** `Start at` takes a whole number in this range (hand-off 4.7); the line under a wrong one says so. */
export const START = { least: 1, most: 999 } as const
export const START_WRONG = `Start at a number from ${String(START.least)} to ${String(START.most)}`

export const startIsGood = (n: number) => Number.isInteger(n) && n >= START.least && n <= START.most

/** The toast after fewer pages took the last spreads (spec 4.7): how many spreads went, and the photos on them
 *  back in the tray (`2 spreads removed. Their 5 photos are back in the tray.`, `1 spread removed. Its 3 photos are
 *  back in the tray.`, `2 spreads removed.`). */
export function takenText(spreads: number, photos: number) {
  const head = spreads === 1 ? "1 spread removed." : `${String(spreads)} spreads removed.`
  if (photos === 0) return head
  const whose = spreads === 1 ? "Its" : "Their"
  const tail = photos === 1 ? `${whose} photo is back in the tray.` : `${whose} ${String(photos)} photos are back in the tray.`
  return `${head} ${tail}`
}
