import type { ComponentType } from "react"

/** One card of the components page. Each card is its own file `sections/<nn>-<name>.tsx`
 *  (spec 5): `export const card: CardMeta` plus the card's body as the default export. Cards are
 *  collected here and ordered by the number, so items never edit a shared list. */
export type CardMeta = {
  /** Anchor for `#/components/<section>`. */
  id: string
  title: string
  /** The side list's group (Foundations, Actions, Fields, Feedback, Overlays). */
  group: string
  /** Grid columns of 12. */
  span: number
  note?: string
}
type CardModule = { card: CardMeta; default: ComponentType }

const modules = import.meta.glob<CardModule>("./sections/*.tsx", { eager: true })

export const CARDS: readonly (CardMeta & { Body: ComponentType })[] = Object.entries(modules)
  .sort(([a], [b]) => a.localeCompare(b, "en", { numeric: true }))
  .map(([, m]) => ({ ...m.card, Body: m.default }))
