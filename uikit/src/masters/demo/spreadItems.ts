import type { DesignFrame, MasterItemData } from "../../design/demo/spreads"
import { liveValues, shownText, textOf } from "../../design/demo/typing"
import { SAMPLE_BOOK } from "../../frame/demo/sampleBook"
import { type Master, numbersOn, textsOf } from "./masters"

/* A master's items on a spread as the book holds the master now (rd-masters M243, M246; Spec 4.4, 4.5; hand-off 4.4
   "Its spreads print no page numbers", "Changes appear on 11 spreads"): the spread draws the items of the master it
   takes, read from the book's masters (the state the row's picture and the master opened again read, M238), not a
   fixed list: their place, their words and their alignment. Kit only: the product keeps its own. */

/** What the spread's master makes of the spread's master items. */
export interface ItemsOfMaster {
  /** The items its master does not show as items: its page numbers while `Show on this master` is off, a running
   *  head it has no text for (B has none) or no words in, a running head set in another type (drawn as a text). */
  off: ReadonlySet<string>
  /** The items it shows, placed where its texts stand now (a head moved on the master moves on its spreads), with
   *  their words (typed on the master, live parts said for the spread's pages) and alignment. */
  at: Readonly<Record<string, MasterItemData>>
  /** Its texts the spread has no item for (B's `Chapter title`, a text drawn on the master) and its running heads
   *  set in another type than the running head's, empty ones left out: drawn in the master's type. */
  texts: readonly DesignFrame[]
}

/** An item's anchor from its master's text box: the left edge (the right one on the `r` side), the middle line. */
export const anchorOf = (f: DesignFrame, side: MasterItemData["side"]) => ({
  x: side === "r" ? f.x + f.w : f.x,
  y: f.y + f.h / 2,
})

const hasWords = (f: DesignFrame) => (f.lines ?? []).some((l) => l !== "")

/** A head the item can draw: the running head's type (Caption), set to one side. */
const asItem = (f: DesignFrame) => f.textStyle === "caption" && f.align !== "center"

/** `items`: the spread's master items as the master gives them (their sample places); `master`: the one the spread
 *  takes, as the book holds it (undefined for None: then nothing is the master's); `pages`: the spread's, what the
 *  live parts of its heads say there. */
export function itemsOfMaster(
  items: readonly MasterItemData[],
  master: Master | undefined,
  pages: string,
): ItemsOfMaster {
  const texts = textsOf(master)
  const numbers = master !== undefined && numbersOn(master)
  const values = liveValues(undefined, SAMPLE_BOOK.title, pages)
  const off = new Set<string>()
  const at: Record<string, MasterItemData> = {}
  const restyled: DesignFrame[] = []
  for (const item of items) {
    if (item.kind === "number") {
      if (!numbers) off.add(item.id)
      continue
    }
    const f = texts.find((t) => t.id === item.id)
    if (!f || !hasWords(f)) {
      off.add(item.id)
      continue
    }
    if (!asItem(f)) {
      off.add(item.id)
      restyled.push(f)
      continue
    }
    const side = f.align === "right" ? "r" : "l"
    const text = shownText(textOf(f.lines), values).replaceAll("\n", " ")
    at[item.id] = { ...item, ...anchorOf(f, side), side, text }
  }
  const extra = texts.filter((t) => !items.some((i) => i.id === t.id) && hasWords(t))
  return { off, at, texts: [...restyled, ...extra] }
}
