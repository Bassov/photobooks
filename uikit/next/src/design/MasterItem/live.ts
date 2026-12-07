import { createContext } from "react"
import type { MasterItemData } from "../demo/spreads"

/** What a host that lets a master's items be used gives them (rd-masters M12, Spec 4.5). Without it (rd-design's
 *  pages) an item is drawn only: nothing under the pointer, no click, no menu. */
export interface MasterItemLive {
  /** Items this spread hides: not drawn at all. */
  hidden: ReadonlySet<string>
  /** Items this spread made its own (overridden): drawn as at rest, no longer the master's to click. */
  own: ReadonlySet<string>
  /** The item drawn under the pointer as the scenario opens (MI02). */
  under?: string
  /** A click with the Select tool: the status line's sentence. */
  onSay: (item: MasterItemData) => void
  /** A right click with the Select tool (client px): the item's menu at the pointer. */
  onMenu: (item: MasterItemData, x: number, y: number) => void
  /** Ctrl Shift click (⌘ Shift on a Mac): overridden at once. */
  onOverride: (item: MasterItemData) => void
  /** The spread's master (`A`): a selected changed item's tag spells it out (rd-masters M13). */
  master?: string
  /** The changed item selected (M13): its 2 px line, its handles and its tag spelled out. */
  selected?: string | null
  /** A press or a right click on a changed item with the Select tool selects it (M13). */
  onSelect?: (item: MasterItemData) => void
  /** A double click on a changed item: typed in (M13; the panel's field). */
  onEdit?: (item: MasterItemData) => void
  /** The item whose row of `Changed on this spread` is under the pointer or has focus (M14): its 1 px line. */
  lined?: string | null
  /** Items drawn otherwise than the spread's sample has them (M14): a reset item as its master has it. */
  drawn?: Readonly<Record<string, MasterItemData>>
  /** The tag an item shows at rest (M14: the spread's master's letter; `null` for none, a spread's own frame). */
  tagOf?: (item: MasterItemData) => string | null
}

export const MasterItemContext = createContext<MasterItemLive | null>(null)
