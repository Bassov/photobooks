import type { DesignFrame, MasterItemData } from "../../design/demo/spreads"
import { type Master, numbersOn, textsOf } from "./masters"

/* A master's items on a spread as the book holds the master now (rd-masters M243; Spec 4.4, 4.5; hand-off 4.4 "Its
   spreads print no page numbers"): the spread draws the items of the master it takes, read from the book's masters
   (the state the row's picture and the master opened again read, M238), not a fixed list. Kit only: the product
   keeps its own. */

/** What the spread's master makes of the spread's master items. */
export interface ItemsOfMaster {
  /** The items its master does not show: its page numbers while `Show on this master` is off, a running head it
   *  has no text for (B has none). */
  off: ReadonlySet<string>
  /** The items it shows, placed where its texts stand now (a head moved on the master moves on its spreads). */
  at: Readonly<Record<string, MasterItemData>>
  /** Its texts the spread has no item for (B's `Chapter title`, a text drawn on the master), empty ones left out. */
  texts: readonly DesignFrame[]
}

/** An item's anchor from its master's text box: the left edge (the right one on the `r` side), the middle line. */
export const anchorOf = (f: DesignFrame, side: MasterItemData["side"]) => ({
  x: side === "r" ? f.x + f.w : f.x,
  y: f.y + f.h / 2,
})

/** `items`: the spread's master items as the master gives them (their sample places); `master`: the one the spread
 *  takes, as the book holds it (undefined for None: then nothing is the master's). */
export function itemsOfMaster(items: readonly MasterItemData[], master: Master | undefined): ItemsOfMaster {
  const texts = textsOf(master)
  const numbers = master !== undefined && numbersOn(master)
  const off = new Set<string>()
  const at: Record<string, MasterItemData> = {}
  for (const item of items) {
    if (item.kind === "number") {
      if (!numbers) off.add(item.id)
      continue
    }
    const f = texts.find((t) => t.id === item.id)
    if (f) at[item.id] = { ...item, ...anchorOf(f, item.side) }
    else off.add(item.id)
  }
  const extra = texts.filter((t) => !items.some((i) => i.id === t.id) && (t.lines ?? []).some((l) => l !== ""))
  return { off, at, texts: extra }
}
