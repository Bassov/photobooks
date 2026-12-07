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
}

export const MasterItemContext = createContext<MasterItemLive | null>(null)
