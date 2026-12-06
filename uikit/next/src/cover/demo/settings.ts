/* Book settings' values in the kit (Designer spec rd-cover 4.7, Studio `12-book-settings.js`): the sample book at
   rest, the lists' words. Later items add the size list's measures (C12), the pages' and numbers' rules (C13), the
   shop's warnings and their sentences (C14). */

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
}

/** One warning under the shop (hand-off 4.7): its first sentence in 600, the rest in 400. */
export interface ShopWarning {
  lead: string
  rest: string
}

/** The sample book at rest (`12`): Custom 280 × 210 mm landscape, 26 pages, endpapers, page numbers outer from 1,
 *  Generic, printed, matte. */
export const REST: BookSettingsValue = {
  size: "custom",
  orientation: "landscape",
  w: 280,
  h: 210,
  pages: 26,
  endpapers: true,
  numbers: { show: true, position: "outer", start: 1, format: "arabic", skipFirst: true },
  shop: "generic",
  material: "printed",
  lamination: "matte",
}

export const PAGE_SIZES: readonly { id: PageSizeId; name: string }[] = [
  { id: "a6", name: "A6" },
  { id: "a5", name: "A5" },
  { id: "a4", name: "A4" },
  { id: "a3", name: "A3" },
  { id: "letter", name: "Letter" },
  { id: "square-20", name: "Square 20" },
  { id: "square-30", name: "Square 30" },
  { id: "custom", name: "Custom" },
]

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

/** A number in mm as the shop's line writes it: no trailing zeros (3, 3.175, 12.7). */
export const mm = (n: number) => `${String(Number(n.toFixed(3)))} mm`
