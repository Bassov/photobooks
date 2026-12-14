import { useState } from "react"
import {
  copyName,
  freeName,
  type PickedShop,
  type Shop,
  type ShopEdit,
  type ShopNumber,
  type ShopNumbers,
  type ShopOpening,
  SHOPS,
} from "../shops"
import type { SettingsStart } from "./state"

/* Print shops in the kit (Designer spec rd-settings 4.6; hand-off 4.7; Studio screens/_settings.js `BUILT_IN`,
   `OWN`). Sample values: Generic's numbers are board 52 fig 7's, Lulu's the old kit's catalogue (rounded), the
   copy's 14's. Nothing is sent anywhere. The types, the words and what is made from them live in `settings/shops.ts`
   (rd-prod-w7 KS2); the demo's parts still import them from here. */

export * from "../shops"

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
