import type { CSSProperties, MouseEvent, PointerEvent } from "react"
import type { DesignFrame } from "../../design/demo/spreads"
import { liveValues } from "../../design/demo/typing"
import { MasterTag } from "../../design/MasterItem/MasterItem"
import { TextFrame } from "../../design/TextFrame/TextFrame"
import { SAMPLE_BOOK } from "../../frame/demo/sampleBook"
import "./MasterText.css"

const pct = (f: number) => `${(f * 100).toFixed(4)}%`
const WHOLE = { x: 0, y: 0, w: 1, h: 1 }

/** What a master's text answers on its spread (rd-masters M245, hand-off 4.5), as a master's item does. */
export interface MasterTextLive {
  /** A click with the Select tool: the status line's sentence. */
  onSay: () => void
  /** A right click with the Select tool (client px): its menu at the pointer. */
  onMenu: (x: number, y: number) => void
  /** Ctrl Shift click (⌘ Shift on a Mac): overridden at once. */
  onOverride: () => void
}

export interface MasterTextProps {
  /** The master's text: its box (fractions of the spread), lines, type and alignment, as its master sets it (or as
   *  the spread keeps it once overridden). */
  frame: DesignFrame
  /** The tag beside it: the master's letter; `null` for none (a kept text, the spread's own frame). */
  tag: string | null
  /** The spread's pages: what its live parts say there. */
  pages: string
  /** The master's still (not the spread's own): it answers the Select tool. Without it, it is drawn only. */
  live?: MasterTextLive
  /** Its row of `Changed on this spread` under the pointer or with focus: its 1 px line (M14). */
  lined?: boolean
  /** The spread's own (overridden, M245): drawn as at rest. */
  own?: boolean
}

/** The Select tool is in hand and the hand does not pan (rd-masters 4.5, as `MasterItem`). */
const selecting = (el: Element) => !el.closest(".pk-design-table[data-tool], .pk-table-view[data-hand]")

/** A master's text on a spread with no item of the spread's own (rd-masters M243: B's `Chapter title` on a spread
 *  that takes B; a text drawn on a master): in the master's type at the master's place (M244), behind the
 *  photographs, its dashed outline and its tag as a master's item has them. It answers as a master's item does
 *  (M245, hand-off 4.5) where no frame of the spread covers it: the 1 px ink line under the pointer, a click says
 *  where it comes from and picks nothing, a right click opens its menu, Ctrl / ⌘ Shift click overrides it. */
export function MasterText({ frame, tag, pages, live, lined = false, own = false }: MasterTextProps) {
  const box: CSSProperties = { left: pct(frame.x), top: pct(frame.y), width: pct(frame.w), height: pct(frame.h) }
  const handlers = live
    ? {
        // a press starts nothing: no marquee, no selection (Spec 4.5)
        onPointerDown: (e: PointerEvent<HTMLDivElement>) => {
          if (e.button === 0 && selecting(e.currentTarget)) e.stopPropagation()
        },
        onClick: (e: MouseEvent<HTMLDivElement>) => {
          if (!selecting(e.currentTarget)) return
          if ((e.ctrlKey || e.metaKey) && e.shiftKey) live.onOverride()
          else live.onSay()
        },
        onContextMenu: (e: MouseEvent<HTMLDivElement>) => {
          e.preventDefault()
          e.stopPropagation()
          if (selecting(e.currentTarget)) live.onMenu(e.clientX, e.clientY)
        },
      }
    : {}
  return (
    <div
      className="pk-master-text"
      data-item={frame.id}
      data-master={tag ?? undefined}
      data-live={live ? "" : undefined}
      data-own={own ? "" : undefined}
      data-look={lined ? "hover" : undefined}
      style={box}
      {...handlers}
    >
      <TextFrame
        frame={WHOLE}
        lines={frame.lines}
        textStyle={frame.textStyle}
        of={{
          id: `spread-${tag ?? "own"}-${frame.id}`,
          align: frame.align,
          values: liveValues(undefined, SAMPLE_BOOK.title, pages),
        }}
      />
      {tag === null ? null : <MasterTag text={tag} />}
    </div>
  )
}
