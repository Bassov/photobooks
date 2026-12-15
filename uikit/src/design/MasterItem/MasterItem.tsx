import { type MouseEvent, type PointerEvent, useContext, useLayoutEffect, useRef, useState } from "react"
import { createPortal } from "react-dom"
import type { Frame } from "../../book/types"
// the item's type and place are the paper's (`PaperItem`'s rules), here before Design's marks as they always were
import "../../book/SpreadPaper/SpreadPaper.css"
import { useTableCamera } from "../../frame/Table/Table"
import type { MasterItemData } from "../types"
import { FrameOutline } from "../FrameOutline/FrameOutline"
import { Handles } from "../Handles/Handles"
import { MasterItemContext } from "./live"
import "./MasterItem.css"

export interface MasterTagProps {
  /** `A`, or spelled out: `from master A`, `changed from master A`. */
  text: string
  /** Changed on this spread (rd-masters M13): ink, a darker ring. */
  changed?: boolean
}

/** The tag of what comes from the master (Studio kit.css `.k-atag`, `.k-atag.is-on`): display only; its menu
 *  and the overrides are rd-masters'. Placed by its item, 11.1 px beside it (19.1 while a changed item is
 *  selected: rd-masters 4.5), centred on its middle line. */
export function MasterTag({ text, changed = false }: MasterTagProps) {
  return (
    <span className="pk-master-tag" data-state={changed ? "changed" : undefined}>
      {text}
    </span>
  )
}

/** The Select tool is in hand and the hand does not pan (rd-masters 4.5: the item answers the Select tool only). */
const selecting = (el: Element) => !el.closest(".pk-design-table[data-tool], .pk-table-view[data-hand]")

const pct = (f: number) => `${(f * 100).toFixed(4)}%`

export interface MasterItemProps {
  item: MasterItemData
  /** `false`: the item's words are not drawn, for a host that paints them itself (rd-prod-w4 KM4, R8); the box keeps
   *  their size (they stand in it unseen) and the dashed line, the tag and the lines are drawn as ever. */
  words?: false
}

/** Something the master adds (Studio kit.css `.k-mhead`, `.k-mnum`, `.is-inh`): a running head or a page number
 *  set in the book's type, its dashed outline and its tag. Behind the photographs. Under a `MasterItemContext`
 *  (rd-masters M12, Spec 4.5) it answers the Select tool: the 1 px ink line under the pointer, a click says where
 *  it comes from and picks nothing, a right click opens its menu, Ctrl / ⌘ Shift click overrides it; a hidden
 *  item is not drawn. Changed on this spread (M13) it is the spread's own: a press or a right click selects it,
 *  selected it shows the 2 px line and the handles of its size on the screen (addendum rd-masters-1) over the
 *  dashed line and its tag spelled out, `changed from master A`; at rest it looks as any item from the master.
 *  Without a context it is drawn only. The item itself is `book/SpreadPaper/PaperItem`'s markup (its rules in
 *  `SpreadPaper.css`), drawn here so the part needs no sample type. */
export function MasterItem({ item: sample, words }: MasterItemProps) {
  const live = useContext(MasterItemContext)
  const item = live?.drawn?.[sample.id] ?? sample
  const cam = useTableCamera()
  const el = useRef<HTMLDivElement>(null)
  const own = live?.own.has(item.id) ?? false
  const picked = own && live?.selected === item.id
  // selected: its box as fractions of the spread and the selection's layer (DesignSurface's `pk-design-over`,
  // outside the paper, which clips: a handle over the paper's edge shows whole, as a frame's does)
  const [sel, setSel] = useState<{ host: Element; box: Frame; px: { w: number; h: number } } | null>(null)
  useLayoutEffect(() => {
    const node = el.current
    const paper = node?.parentElement
    const host = node?.closest(".pk-design-stage")?.querySelector(".pk-design-over")
    if (!picked || !node || !paper || !host) {
      setSel(null)
      return
    }
    const measure = () => {
      // fractions of the paper from the boxes on the screen (whole-pixel offsets would round the type's width)
      const p = paper.getBoundingClientRect()
      const r = node.getBoundingClientRect()
      const box = { x: (r.left - p.left) / p.width, y: (r.top - p.top) / p.height, w: r.width / p.width, h: r.height / p.height }
      setSel({ host, box, px: { w: box.w * paper.offsetWidth, h: box.h * paper.offsetHeight } })
    }
    measure()
    // its size follows its type (the web font comes in after the first paint)
    const ro = new ResizeObserver(measure)
    ro.observe(node)
    return () => ro.disconnect()
  }, [picked, item])
  if (live?.hidden.has(item.id)) return null
  // the sample's already changed items and the ones overridden here are the spread's own
  const usable = live && !item.changed && !own ? live : null
  const mine = live && own ? live : null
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
    : mine
      ? {
          // the spread's own: a press selects it and starts no marquee (M13)
          onPointerDown: (e: PointerEvent<HTMLDivElement>) => {
            if (e.button !== 0 || !selecting(e.currentTarget)) return
            e.stopPropagation()
            mine.onSelect?.(item)
          },
          onDoubleClick: (e: MouseEvent<HTMLDivElement>) => {
            if (selecting(e.currentTarget)) mine.onEdit?.(item)
          },
          onContextMenu: (e: MouseEvent<HTMLDivElement>) => {
            e.preventDefault()
            e.stopPropagation()
            if (!selecting(e.currentTarget)) return
            mine.onSelect?.(item)
            mine.onMenu(item, e.clientX, e.clientY)
          },
        }
      : {}
  const zoom = cam?.zoom ?? 1
  const tag = picked ? `changed from master ${live?.master ?? "A"}` : live?.tagOf ? live.tagOf(item) : item.tag
  return (
    <div
      ref={el}
      className="pk-master-item"
      data-item={item.id}
      data-kind={item.kind}
      data-side={item.side}
      style={{ left: pct(item.x), top: pct(item.y) }}
      data-marks=""
      data-live={usable ? "" : undefined}
      data-look={(usable && usable.under === item.id) || live?.lined === item.id ? "hover" : undefined}
      data-own={own ? "" : undefined}
      data-picked={picked ? "" : undefined}
      {...handlers}
    >
      {words === false ? (
        <span data-words="off" style={{ visibility: "hidden" }}>
          {item.text}
        </span>
      ) : (
        item.text
      )}
      {picked && sel
        ? createPortal(
            <div className="pk-master-item-sel" data-sel-item={item.id}>
              <FrameOutline frame={sel.box} state="selected" />
              <Handles frame={sel.box} screen={{ w: sel.px.w * zoom, h: sel.px.h * zoom }} />
            </div>,
            sel.host,
          )
        : null}
      {tag === null ? null : <MasterTag text={tag} changed={live ? picked : item.changed === true} />}
    </div>
  )
}
