import { useState } from "react"
import type { SettingsStart } from "./state"

/* Print shops in the kit (Designer spec rd-settings 4.6; hand-off 4.7; Studio screens/_settings.js `BUILT_IN`,
   `OWN`, `GROUPS`). Sample values: Generic's numbers are board 52 fig 7's, Lulu's the old kit's catalogue (rounded),
   the copy's 14's. Nothing is sent anywhere. */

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

const GENERIC: ShopNumbers = {
  smallest: 50,
  largest: 500,
  bleed: 3,
  safe: 5,
  fewest: 20,
  most: 120,
  step: 2,
  spineBase: 5.8,
  spinePerPage: 0.1,
  wrap: 15,
  hinge: 8,
  warnUnder: 150,
  minimum: 100,
}

const LULU: ShopNumbers = {
  smallest: 152,
  largest: 305,
  bleed: 3.2,
  safe: 12.7,
  fewest: 24,
  most: 240,
  step: 2,
  spineBase: 8,
  spinePerPage: 0.2,
  wrap: 15,
  hinge: 8,
  warnUnder: 300,
  minimum: 150,
}

export const GENERIC_SHOP: Shop = { id: "generic", name: "Generic", numbers: GENERIC }
export const LULU_SHOP: Shop = { id: "lulu", name: "Lulu Photo book", numbers: LULU }

/** The shops the product brings: not choosable, each with `Duplicate`. */
export const BUILT_IN: readonly Shop[] = [GENERIC_SHOP, LULU_SHOP]

/** 14's shop of one's own. */
export const GENERIC_COPY: Shop = {
  id: "generic-copy",
  name: "Generic copy",
  numbers: { ...GENERIC, smallest: 100, largest: 320, bleed: 5, safe: 8, fewest: 24, most: 200, spineBase: 6, spinePerPage: 0.12 },
}

/** A row's facts, made from the kept numbers: `Bleed 5 mm, safe 8 mm, 24–200 pages`. */
export function factsOf(n: ShopNumbers): string {
  return `Bleed ${String(n.bleed)} mm, safe ${String(n.safe)} mm, ${String(n.fewest)}–${String(n.most)} pages`
}

/** The first free name of `base`, `base 2`, `base 3`, … */
function freeName(base: string, taken: readonly string[]): string {
  if (!taken.includes(base)) return base
  let n = 2
  while (taken.includes(`${base} ${String(n)}`)) n += 1
  return `${base} ${String(n)}`
}

/** A copy's name: `<name> copy`, then `<name> copy 2`, … */
export const copyName = (name: string, taken: readonly string[]) => freeName(`${name} ${SHOPS.copy}`, taken)

/** How the picked shop's card opens in a scenario (PS03–PS07); once anything is done it opens at rest. */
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

/** A scenario's start of the section. */
export interface ShopsStart {
  /** The shops of one's own, in their order. */
  own: readonly Shop[]
  /** The picked one's id (`null`: none). */
  picked: string | null
  /** The id of the shop new books start with. */
  forNew: string
  /** `For new books` opens at once (PS09). */
  forNewOpen?: boolean
  /** How the picked shop's card opens. */
  opening?: ShopOpening
}

/** What the picked shop's card can do (the "…": Rename, Duplicate, Delete…; spec 4.6). It travels on the picked
 *  shop, so the page passes the card nothing but the shop. */
export interface ShopEdit {
  /** The name typed is kept (trimmed; an empty name is not kept). */
  rename: (name: string) => void
  duplicate: () => void
  /** After `Delete print shop`: the next of one's own is picked (the one before when it was last), and new
   *  books fall back to Generic when they started with it. */
  remove: () => void
  /** New books start with this shop (the question's second sentence). */
  isForNew: boolean
  opening: ShopOpening
}

/** The picked shop with its card's commands. */
export type PickedShop = Shop & { edit?: ShopEdit }

export const SHOPS_AT_REST: ShopsStart = { own: [GENERIC_COPY], picked: GENERIC_COPY.id, forNew: GENERIC_SHOP.id }

/** A scenario's start on Print shops, opened from the book. */
export function printShops(shops: ShopsStart): SettingsStart & { shops: ShopsStart } {
  return { section: "Print shops", back: "book", shops }
}

/** The shop picked after `gone` is deleted: the next of one's own, the one before when it was last, or none. */
export function nextAfter(own: readonly Shop[], gone: string): string | null {
  const at = own.findIndex((s) => s.id === gone)
  return (own[at + 1] ?? own[at - 1] ?? null)?.id ?? null
}

/** The section's state: the list, the picked shop, its numbers as kept, the card's commands. */
export function useShops(start: ShopsStart = SHOPS_AT_REST) {
  const [own, setOwn] = useState<readonly Shop[]>(start.own)
  const [picked, setPicked] = useState<string | null>(start.picked)
  const [forNew, setForNew] = useState(start.forNew)
  const [made, setMade] = useState(0)
  // how the picked card opens: the scenario's, then a new shop's name in its field; gone once another is picked
  const [opening, setOpening] = useState<{ id: string | null; how: ShopOpening }>({
    id: start.picked,
    how: start.opening ?? {},
  })
  const names = own.map((s) => s.name)

  const pick = (id: string | null) => {
    setPicked(id)
    setOpening({ id: null, how: {} })
  }

  /** Adds a shop last under `Your own` and picks it. */
  const add = (name: string, numbers: ShopNumbers, how: ShopOpening = {}) => {
    const id = `own-${String(made + 1)}`
    setMade(made + 1)
    setOwn([...own, { id, name, numbers }])
    setPicked(id)
    setOpening({ id, how })
  }

  const duplicate = (shop: Shop) => {
    add(copyName(shop.name, names), shop.numbers)
  }

  const shop = own.find((s) => s.id === picked) ?? null
  const edit = (s: Shop): ShopEdit => ({
    rename: (name) => {
      setOwn(own.map((o) => (o.id === s.id ? { ...o, name } : o)))
    },
    duplicate: () => {
      duplicate(s)
    },
    remove: () => {
      setOwn(own.filter((o) => o.id !== s.id))
      pick(nextAfter(own, s.id))
      if (forNew === s.id) setForNew(GENERIC_SHOP.id)
    },
    isForNew: forNew === s.id,
    opening: opening.id === s.id ? opening.how : {},
  })

  return {
    builtIn: BUILT_IN,
    own,
    picked: shop ? ({ ...shop, edit: edit(shop) } satisfies PickedShop) : null,
    forNew,
    forNewOpen: start.forNewOpen ?? false,
    pick,
    pickForNew: setForNew,
    duplicate,
    /** `New print shop`: Generic's numbers, the name in its field, all of it selected. */
    create: () => {
      add(freeName(SHOPS.newShop, names), GENERIC, { name: "all" })
    },
    keep: (id: string, key: ShopNumber, value: number) => {
      setOwn(own.map((s) => (s.id === id ? { ...s, numbers: { ...s.numbers, [key]: value } } : s)))
    },
  }
}

export type ShopsState = ReturnType<typeof useShops>
