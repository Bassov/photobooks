/* Print shops' parts by props (Designer spec rd-settings 4.6; hand-off 4.7; Studio screens/_settings.js `GROUPS`;
   rd-prod-w7 KS2): a shop's numbers, the card's groups, the section's words and what is made from them. Nothing of
   the sample: the demo's shops, `useShops` and the scenarios' starts stay in `demo/shops.ts`. */

/** A shop's numbers, in the card's order. */
export interface ShopNumbers {
  smallest: number
  largest: number
  bleed: number
  safe: number
  fewest: number
  most: number
  step: number
  spineBase: number
  spinePerPage: number
  wrap: number
  hinge: number
  warnUnder: number
  minimum: number
}

export type ShopNumber = keyof ShopNumbers

export interface Shop {
  id: string
  name: string
  numbers: ShopNumbers
}

/** Every word of the section. */
export const SHOPS = {
  forNew: "For new books",
  builtIn: "Built in",
  own: "Your own",
  builtInList: "Built-in print shops",
  ownList: "Your print shops",
  duplicate: "Duplicate",
  newShop: "New print shop",
  none: "None yet. Duplicate a built-in shop, or start a new one.",
  copy: "copy",
  /** The card's "…" (spec 4.6), named by what it holds. */
  more: "Rename, Duplicate, Delete…",
  rename: "Rename",
  delete: "Delete…",
  name: "Name",
  /** Delete…'s question (hand-off 4.7, `52` fig 6). */
  ask: (name: string) => `Delete “${name}”?`,
  keeps: "Books that use it keep its numbers.",
  fallsBack: (name: string) => `New books will start with ${name}.`,
  confirmDelete: "Delete print shop",
} as const

/** The card's groups: a head, then its rows (label, number, unit). */
export const GROUPS: readonly { title: string; rows: readonly { key: ShopNumber; label: string; unit?: string }[] }[] = [
  {
    title: "Page",
    rows: [
      { key: "smallest", label: "Smallest page side", unit: "mm" },
      { key: "largest", label: "Largest page side", unit: "mm" },
      { key: "bleed", label: "Bleed", unit: "mm" },
      { key: "safe", label: "Safe margin", unit: "mm" },
    ],
  },
  {
    title: "Pages",
    rows: [
      { key: "fewest", label: "Fewest" },
      { key: "most", label: "Most" },
      { key: "step", label: "Step" },
    ],
  },
  {
    title: "Cover",
    rows: [
      { key: "spineBase", label: "Spine base", unit: "mm" },
      { key: "spinePerPage", label: "Spine per page", unit: "mm" },
      { key: "wrap", label: "Wrap", unit: "mm" },
      { key: "hinge", label: "Hinge", unit: "mm" },
    ],
  },
  {
    title: "Image quality",
    rows: [
      { key: "warnUnder", label: "Warn under", unit: "ppi" },
      { key: "minimum", label: "Minimum", unit: "ppi" },
    ],
  },
]

/** A row's facts, made from the kept numbers: `Bleed 5 mm, safe 8 mm, 24–200 pages`. */
export function factsOf(n: ShopNumbers): string {
  return `Bleed ${String(n.bleed)} mm, safe ${String(n.safe)} mm, ${String(n.fewest)}–${String(n.most)} pages`
}

/** The first free name of `base`, `base 2`, `base 3`, … */
export function freeName(base: string, taken: readonly string[]): string {
  if (!taken.includes(base)) return base
  let n = 2
  while (taken.includes(`${base} ${String(n)}`)) n += 1
  return `${base} ${String(n)}`
}

/** A copy's name: `<name> copy`, then `<name> copy 2`, … */
export const copyName = (name: string, taken: readonly string[]) => freeName(`${name} ${SHOPS.copy}`, taken)

/** How the picked shop's card opens (a scenario's PS03–PS07, a new shop's name); once anything is done it opens at
 *  rest. */
export interface ShopOpening {
  /** Typed values not kept, each checked as if its field had been left (PS03). */
  wrong?: Partial<ShopNumbers>
  /** The "…" menu stands open (PS04). */
  menu?: boolean
  /** The name in its field: the caret at the end (Rename, PS05) or all of it selected (a new shop, PS06). */
  name?: "end" | "all"
  /** Delete…'s question is asked (PS07). */
  asking?: boolean
}

/** What the picked shop's card can do (the "…": Rename, Duplicate, Delete…; spec 4.6). It travels on the picked
 *  shop, so the page passes the card nothing but the shop. */
export interface ShopEdit {
  /** The name typed is kept (trimmed; an empty name is not kept). */
  rename: (name: string) => void
  duplicate: () => void
  /** After `Delete print shop`: the next of one's own is picked (the one before when it was last), and new
   *  books fall back to the card's `fallback` when they started with it. */
  remove: () => void
  /** New books start with this shop (the question's second sentence). */
  isForNew: boolean
  opening: ShopOpening
}

/** The picked shop with its card's commands. */
export type PickedShop = Shop & { edit?: ShopEdit }
