import { type DesignFrame, type DesignGuide, type MasterItemData, SPREAD_MM, spreadAt } from "../../design/demo/spreads"
import { textOf } from "../../design/demo/typing"
import {
  type ChangeRow,
  changeRows,
  type ChangeWord,
  changeWord,
  guideWord,
  type ItemKind,
  type ItemLook,
} from "./changeWord"
import { HEAD_ITEMS } from "./heads"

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
  return `${pageWord(item, pages)}, changed from master ${master}`
}

/** The page a thing stands on (`Page 7`): a kept item's panel says only that, as a text frame's (rd-masters M250). */
export function pageWord(item: Pick<MasterItemData, "side">, pages: string): string {
  const [left = pages, right = left] = pages.split("–")
  return `Page ${item.side === "r" ? right : left}`
}

/** The ids that are in one state. */
export const idsOf = (c: SpreadChanges, how: ItemChange): ReadonlySet<string> =>
  new Set(Object.keys(c).filter((id) => c[id] === how))

/** What a master adds to a spread: one of its items, or (`text`) a text of its with no item of the spread's own. */
export type ThingKind = MasterItemData["kind"] | "text"

/** What the item is, in a sentence's words (`Running head`, `Page number`; `Text` for a master's text that is not a
 *  running head: Designer decision, rd-masters M245). */
export const thingOf = (item: { kind: ThingKind }): string =>
  item.kind === "head" ? "Running head" : item.kind === "number" ? "Page number" : "Text"

/** The toast after Hide (hand-off 4.5): `Page number hidden on pages 7–8`, `Text hidden on pages 7–8`. */
export const hiddenSentence = (item: { kind: ThingKind }, pages: string): string =>
  `${thingOf(item)} hidden on pages ${pages}`

/** The toast after `Reset to master` under the list (hand-off 4.5): `Pages 7–8 follow master A again`. */
export const followSentence = (pages: string, master: string): string => `Pages ${pages} follow master ${master} again`

/** Master A's items as the masters' scenarios have them: the running heads typed there (`heads.ts`) and the page
 *  numbers drawn on a spread that changes nothing of them (pages 11–12). */
const MASTER_ITEMS: readonly MasterItemData[] = [...HEAD_ITEMS, ...spreadAt(5).items]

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

/** What a master's text looks like (rd-masters M245): its box, words, type and alignment. */
const frameLook = (f: DesignFrame): ItemLook => ({
  x: f.x,
  y: f.y,
  w: f.w,
  h: f.h,
  angle: 0,
  text: textOf(f.lines),
  style: f.textStyle ?? "title",
  align: f.align ?? "left",
})

/** The page a master's text stands on: the one its middle is over. */
export const sideOf = (f: DesignFrame): "l" | "r" => (f.x + f.w / 2 < 0.5 ? "l" : "r")

/** A master's text on the spread (rd-masters M245) for the list: as its master has it now (`master`; none once the
 *  spread takes another) and as the spread keeps it (`own`, once overridden). */
export interface TextOfMaster {
  id: string
  /** `head`: a running head drawn as a text (set in another type on its master, or made the spread's own, M249);
   *  `number`: a page number made the spread's own (M249); `text`: any other. */
  kind: "head" | "number" | "text"
  master?: DesignFrame
  own?: DesignFrame
  /** A master's item made the spread's own (M249): its box and words as it stood then, what `own` is told from. */
  from?: DesignFrame
}

/** Both words at once: moved if either is, edited if either is. */
function joined(a: ChangeWord, b: ChangeWord): ChangeWord {
  const moved = a.startsWith("moved") || b.startsWith("moved")
  const edited = a.endsWith("edited") || b.endsWith("edited")
  return moved && edited ? "moved, edited" : moved ? "moved" : edited ? "edited" : "changed"
}

/** `Changed on this spread` for the spread's changes: a changed item's word by what differs from its master's, then
 *  the master's texts (`Text, left`; M245) by the same words; the master's guide last, `moved` once its place
 *  `guideAt` (a fraction of the spread) differs from the master's. */
export function rowsOf(
  items: readonly MasterItemData[],
  changes: SpreadChanges,
  pages: string,
  guideAt: number = MASTER_GUIDE.at,
  texts: readonly TextOfMaster[] = [],
): ChangeRow[] {
  const { id, axis, at } = MASTER_GUIDE
  const guide = { id, axis, mm: at * (axis === "h" ? SPREAD_MM.h : SPREAD_MM.w), word: guideWord(at, guideAt) }
  const things: (ItemKind & { id: string; word: () => ChangeWord })[] = [
    ...items.map((item) => ({
      id: item.id,
      kind: item.kind,
      side: item.side,
      word: () => {
        const m = masterItemOf(item.id, pages)
        const was = m ? changeWord(lookOf(m), lookOf(item)) : "changed"
        // drawn as a text once the spread made it its own (M248, M249): what was done to it since counts too
        const t = texts.find((x) => x.id === item.id)
        const base = t?.from ?? t?.master
        return t?.own && base ? joined(was, changeWord(frameLook(base), frameLook(t.own))) : was
      },
    })),
    ...texts.flatMap((t) => {
      const f = t.own ?? t.master
      if (!f || items.some((i) => i.id === t.id)) return []
      const { master, own } = t
      const word = () => (master && own ? changeWord(frameLook(master), frameLook(own)) : "changed")
      return [{ id: t.id, kind: t.kind, side: sideOf(f), word }]
    }),
  ]
  return changeRows(things, changes, (thing) => thing.word(), [guide])
}
