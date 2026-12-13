import type { ComponentType } from "react"

/** The side list's five groups, in order (spec 5). */
export const GROUPS = ["Foundations", "Actions", "Fields", "Feedback", "Overlays"] as const
export type Group = (typeof GROUPS)[number]

/** One card of the components page. Each card is its own file `sections/<nnn>-<name>.tsx`
 *  (spec 5): `export const card: CardMeta` plus the card's body as the default export. Cards are
 *  collected here and ordered by the number, so items never edit a shared list. */
export type CardMeta = {
  /** Anchor for `#/components/<section>`. */
  id: string
  title: string
  /** The side list's group. */
  group: Group
  /** The card's row in the side list (`_ks.js` SECTIONS; shorter than some titles). A card without
   *  one ("Sizes") follows the row before it. */
  row?: string
  /** Grid columns of 12. */
  span: number
  note?: string
}
type CardModule = { card: CardMeta; default: ComponentType }

const modules = import.meta.glob<CardModule>("./sections/*.tsx", { eager: true })

export const CARDS: readonly (CardMeta & { Body: ComponentType })[] = Object.entries(modules)
  .sort(([a], [b]) => a.localeCompare(b, "en", { numeric: true }))
  .map(([, m]) => ({ ...m.card, Body: m.default }))

export type SideRow = { id: string; label: string }

/** The side list from the cards themselves: the groups that hold a card, each with its rows. */
export function sideList(cards: readonly CardMeta[]): { group: Group; rows: SideRow[] }[] {
  return GROUPS.map((group) => ({
    group,
    rows: cards.filter((c) => c.group === group && c.row).map((c) => ({ id: c.id, label: c.row! })),
  })).filter((g) => g.rows.length > 0)
}

/** The side row a card marks: its own, else the row before it ("Sizes" marks "Buttons"). */
export function rowOf(cards: readonly CardMeta[], index: number): string | undefined {
  for (let i = index; i >= 0; i--) if (cards[i].row) return cards[i].id
  return undefined
}
