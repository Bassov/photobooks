import type { MasterItemData } from "../../design/demo/spreads"

/* A spread's changes to its master's items (rd-masters Spec 4.5, M12): an item overridden is the spread's own
   (`changed`), an item hidden is not drawn there (`hidden`). Kit only: the product keeps its own
   (`overrideParentFrame`, `hideParentItem`). */

export type ItemChange = "changed" | "hidden"

/** By item id; an item not named follows its master. */
export type SpreadChanges = Readonly<Record<string, ItemChange>>

/** The sample's own changes: an item the sample draws as changed (the moved head of pages 7–8) is the spread's. */
export function changesOf(items: readonly MasterItemData[]): SpreadChanges {
  return Object.fromEntries(items.flatMap((i) => (i.changed ? [[i.id, "changed" as const]] : [])))
}

/** Override: the item becomes the spread's own where it stands. */
export const override = (c: SpreadChanges, id: string): SpreadChanges => ({ ...c, [id]: "changed" })

/** Hide on this spread. */
export const hide = (c: SpreadChanges, id: string): SpreadChanges => ({ ...c, [id]: "hidden" })

/** Reset to master (M13): the master's item back, as it comes. */
export const reset = (c: SpreadChanges, id: string): SpreadChanges =>
  Object.fromEntries(Object.entries(c).filter(([k]) => k !== id))

/** The page a changed item stands on, as its panel names it (`Page 8, changed from master A`): a right-hand item
 *  is on the spread's right page. */
export function changedWord(item: Pick<MasterItemData, "side">, pages: string, master: string): string {
  const [left = pages, right = left] = pages.split("–")
  return `Page ${item.side === "r" ? right : left}, changed from master ${master}`
}

/** The ids that are in one state. */
export const idsOf = (c: SpreadChanges, how: ItemChange): ReadonlySet<string> =>
  new Set(Object.keys(c).filter((id) => c[id] === how))

/** What the item is, in a sentence's words (`Running head`, `Page number`). */
export const thingOf = (item: Pick<MasterItemData, "kind">): string =>
  item.kind === "head" ? "Running head" : "Page number"

/** The toast after Hide (hand-off 4.5): `Page number hidden on pages 7–8`. */
export const hiddenSentence = (item: Pick<MasterItemData, "kind">, pages: string): string =>
  `${thingOf(item)} hidden on pages ${pages}`
