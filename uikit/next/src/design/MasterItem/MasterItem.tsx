import { type MouseEvent, type PointerEvent, useContext } from "react"
import type { MasterItemData } from "../demo/spreads"
import { MasterItemContext } from "./live"
import "./MasterItem.css"

const pct = (f: number) => `${(f * 100).toFixed(4)}%`

export interface MasterTagProps {
  /** `A`, or spelled out: `from master A`. */
  text: string
  /** Changed on this spread (rd-masters M13): ink, a darker ring. */
  changed?: boolean
}

/** The tag of what comes from the master (Studio kit.css `.k-atag`, `.k-atag.is-on`): display only; its menu
 *  and the overrides are rd-masters'. Placed by its item, 11.1 px beside it, centred on its middle line. */
export function MasterTag({ text, changed = false }: MasterTagProps) {
  return (
    <span className="pk-master-tag" data-state={changed ? "changed" : undefined}>
      {text}
    </span>
  )
}

/** The Select tool is in hand and the hand does not pan (rd-masters 4.5: the item answers the Select tool only). */
const selecting = (el: Element) => !el.closest(".pk-design-table[data-tool], .pk-table-view[data-hand]")

/** Something the master adds (Studio kit.css `.k-mhead`, `.k-mnum`, `.is-inh`): a running head or a page number
 *  set in the book's type, its dashed outline and its tag. Behind the photographs. Under a `MasterItemContext`
 *  (rd-masters M12, Spec 4.5) it answers the Select tool: the 1 px ink line under the pointer, a click says where
 *  it comes from and picks nothing, a right click opens its menu, Ctrl Shift click overrides it; a hidden item is
 *  not drawn. Without one it is drawn only. */
export function MasterItem({ item }: { item: MasterItemData }) {
  const live = useContext(MasterItemContext)
  if (live?.hidden.has(item.id)) return null
  // the sample's already changed items and the ones overridden here are the spread's own (M13 selects them)
  const usable = live && !item.changed && !live.own.has(item.id) ? live : null
  const handlers = usable
    ? {
        // a press starts nothing: no marquee, no selection (Spec 4.5)
        onPointerDown: (e: PointerEvent<HTMLDivElement>) => {
          if (e.button === 0 && selecting(e.currentTarget)) e.stopPropagation()
        },
        onClick: (e: MouseEvent<HTMLDivElement>) => {
          if (!selecting(e.currentTarget)) return
          if ((e.ctrlKey || e.metaKey) && e.shiftKey) usable.onOverride(item)
          else usable.onSay(item)
        },
        onContextMenu: (e: MouseEvent<HTMLDivElement>) => {
          e.preventDefault()
          e.stopPropagation()
          if (selecting(e.currentTarget)) usable.onMenu(item, e.clientX, e.clientY)
        },
      }
    : {}
  return (
    <div
      className="pk-master-item"
      data-item={item.id}
      data-kind={item.kind}
      data-side={item.side}
      data-live={usable ? "" : undefined}
      data-look={usable && usable.under === item.id ? "hover" : undefined}
      data-own={live?.own.has(item.id) ? "" : undefined}
      style={{ left: pct(item.x), top: pct(item.y) }}
      {...handlers}
    >
      {item.text}
      <MasterTag text={item.tag} changed={item.changed} />
    </div>
  )
}
