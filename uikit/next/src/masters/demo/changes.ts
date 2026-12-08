import { type DesignGuide, type MasterItemData, SPREAD_MM, spreadAt } from "../../design/demo/spreads"
import { type ChangeRow, changeRows, changeWord, guideWord, type ItemLook } from "./changeWord"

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

/** The toast after `Reset to master` under the list (hand-off 4.5): `Pages 7–8 follow master A again`. */
export const followSentence = (pages: string, master: string): string => `Pages ${pages} follow master ${master} again`

/** Master A's items as it has them: drawn on a spread that changes nothing of them (pages 11–12). */
const MASTER_ITEMS = spreadAt(5).items

/** A master's item on a spread of `pages` as the master has it: its place, its words (a page number is the
 *  spread's own page, a live part). */
export function masterItemOf(id: string, pages: string): MasterItemData | undefined {
  const m = MASTER_ITEMS.find((i) => i.id === id)
  if (!m) return undefined
  const [left = pages, right = left] = pages.split("–")
  return m.kind === "number" ? { ...m, text: m.side === "r" ? right : left } : m
}

/** What an item of the kit's sample looks like (rd-masters M14): its anchor and words; its size follows its words
 *  and it is not turned on any sample; a head is set as a caption, a number as body, each to its page's edge. */
const lookOf = (item: MasterItemData): ItemLook => ({
  x: item.x,
  y: item.y,
  w: 0,
  h: 0,
  angle: 0,
  text: item.text,
  style: item.kind === "head" ? "caption" : "body",
  align: item.side === "r" ? "right" : "left",
})

/** Master A's guide on its spreads (rd-masters M15, Spec 4.5; the hand-off's `Guide at 14 mm, across`): 14 mm below
 *  the spread's top, lying across it. On a spread it is in `SpreadChanges` by its id as an item is. */
export const MASTER_GUIDE: DesignGuide = { id: "master-across", axis: "h", at: 14 / SPREAD_MM.h }

/** The toast after a guide's Hide (as an item's, Spec 4.5): `Guide hidden on pages 7–8`. */
export const guideHiddenSentence = (pages: string): string => `Guide hidden on pages ${pages}`

/** `Changed on this spread` for the spread's changes: a changed item's word by what differs from its master's; the
 *  master's guide last, `moved` once its place `guideAt` (a fraction of the spread) differs from the master's. */
export function rowsOf(
  items: readonly MasterItemData[],
  changes: SpreadChanges,
  pages: string,
  guideAt: number = MASTER_GUIDE.at,
): ChangeRow[] {
  const { id, axis, at } = MASTER_GUIDE
  const guide = { id, axis, mm: at * (axis === "h" ? SPREAD_MM.h : SPREAD_MM.w), word: guideWord(at, guideAt) }
  return changeRows(
    items,
    changes,
    (item) => {
      const m = masterItemOf(item.id, pages)
      return m ? changeWord(lookOf(m), lookOf(item)) : "changed"
    },
    [guide],
  )
}
