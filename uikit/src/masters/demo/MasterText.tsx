import { type CSSProperties, type MouseEvent, type PointerEvent, useLayoutEffect, useRef, useState } from "react"
import { createPortal } from "react-dom"
import type { Frame } from "../../book/demo/layouts"
import { DRAG_START_PX } from "../../design/demo/drag"
import type { DesignFrame } from "../../design/demo/spreads"
import { liveValues } from "../../design/demo/typing"
import { FrameOutline } from "../../design/FrameOutline/FrameOutline"
import { Handles } from "../../design/Handles/Handles"
import { MasterTag } from "../../design/MasterItem/MasterItem"
import { TextFrame } from "../../design/TextFrame/TextFrame"
import { useTableCamera } from "../../frame/Table/Table"
import { SAMPLE_BOOK } from "../../frame/demo/sampleBook"
import { fitted, ITEM_PAD, movedBy, sizedBy } from "./ownBox"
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

/** What a master's text the spread made its own answers (rd-masters M247, hand-off 4.5 "Override"), as an
 *  overridden running head does: it is the spread's item. */
export interface MasterTextMine {
  /** Selected: its 2 px line, its handles and its tag spelled out (`changed from master B`). */
  picked: boolean
  /** The spread's master, as the spelled-out tag names it. */
  master: string
  /** A press or a right click with the Select tool selects it. */
  onSelect: () => void
  /** A double click: typed in (its panel's field). */
  onEdit: () => void
  /** A right click (client px): its menu (`Edit text`, `Reset to master`, `Hide on this spread`). */
  onMenu: (x: number, y: number) => void
  /** Moved by a drag or sized by a handle: its new box (fractions of the spread). */
  onPlace: (box: Frame) => void
  /** Kept when the spread took another master (Spec 4.2, 4.5; rd-masters M250): the spread's own frame, no longer
   *  changed from any master. Selected it shows no tag. */
  kept?: boolean
  /** A running head or a page number made the spread's own (M249): its box grows to hold the words typed into it,
   *  as the item's own width follows its words. */
  fit?: boolean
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
  /** The spread's own (overridden, M247): selected, moved, sized and typed in as the spread's item. Without it
   *  (and without `live`) it is drawn only. */
  mine?: MasterTextMine
  /** A running head or a page number made the spread's own (M249): the page it is set to (its tag stands on the
   *  other side of it on the right page, as the item's) and whether it is a page number (the number's type). */
  item?: { side: "l" | "r"; number: boolean }
}

/** The Select tool is in hand and the hand does not pan (rd-masters 4.5, as `MasterItem`). */
const selecting = (el: Element) => !el.closest(".pk-design-table[data-tool], .pk-table-view[data-hand]")

/** Follows the pointer from a press until it is let go (Esc, a lost pointer or the window's blur give the box
 *  back): `to` gets the pointer's way from the press as fractions of the paper, once it is past the drag's start. */
function follow(e: PointerEvent<Element>, paper: Element, from: Frame, to: (dx: number, dy: number) => Frame, place: (f: Frame) => void) {
  const p = paper.getBoundingClientRect()
  if (!(p.width > 0 && p.height > 0)) return
  const x0 = e.clientX
  const y0 = e.clientY
  let started = false
  const ac = new AbortController()
  const giveBack = () => {
    if (started) place(from)
    ac.abort()
  }
  const move = (m: globalThis.PointerEvent) => {
    if (!started && Math.hypot(m.clientX - x0, m.clientY - y0) < DRAG_START_PX) return
    started = true
    place(to((m.clientX - x0) / p.width, (m.clientY - y0) / p.height))
  }
  const key = (k: KeyboardEvent) => {
    if (k.key !== "Escape") return
    k.preventDefault()
    k.stopPropagation()
    giveBack()
  }
  const opts = { signal: ac.signal }
  window.addEventListener("pointermove", move, opts)
  window.addEventListener("pointerup", () => ac.abort(), opts)
  window.addEventListener("pointercancel", giveBack, opts)
  window.addEventListener("blur", giveBack, opts)
  window.addEventListener("keydown", key, { ...opts, capture: true })
}

/** A master's text on a spread with no item of the spread's own (rd-masters M243: B's `Chapter title` on a spread
 *  that takes B; a text drawn on a master): in the master's type at the master's place (M244), behind the
 *  photographs, its dashed outline and its tag as a master's item has them. It answers as a master's item does
 *  (M245, hand-off 4.5) where no frame of the spread covers it: the 1 px ink line under the pointer, a click says
 *  where it comes from and picks nothing, a right click opens its menu, Ctrl / ⌘ Shift click overrides it.
 *  Overridden it is the spread's own (M247), as an overridden running head: a press selects it and a drag moves
 *  it, selected it shows the 2 px line and the handles (a handle's drag sizes it) and its tag spelled out. */
export function MasterText({ frame: given, tag, pages, live, lined = false, mine, item }: MasterTextProps) {
  const el = useRef<HTMLDivElement>(null)
  // the width its words take (fractions of the spread) while it grows to hold them (M249)
  const fit = mine?.fit ?? false
  const [need, setNeed] = useState(0)
  useLayoutEffect(() => {
    if (!fit) return
    let on = true
    const measure = () => {
      const words = el.current?.querySelector(".pk-text-frame-box > div")
      const paper = el.current?.parentElement?.getBoundingClientRect()
      if (!on || !words || !paper || !(paper.width > 0)) return
      const range = document.createRange()
      range.selectNodeContents(words)
      setNeed(range.getBoundingClientRect().width / paper.width + ITEM_PAD)
    }
    measure()
    // made before its type is in (a frame kept as a scenario opens, M251): measured again once it is
    void document.fonts.ready.then(measure)
    return () => {
      on = false
    }
  }, [fit, given.lines])
  const frame = fit ? fitted(given, need, given.align === "right") : given
  const box: CSSProperties = { left: pct(frame.x), top: pct(frame.y), width: pct(frame.w), height: pct(frame.h) }
  const cam = useTableCamera()
  const picked = mine?.picked ?? false
  // selected: the selection's layer (DesignSurface's `pk-design-over`, outside the paper, which clips) and the
  // paper's size in its own pixels (the handles' set follows the box's size on the screen)
  const [sel, setSel] = useState<{ host: Element; paper: { w: number; h: number } } | null>(null)
  useLayoutEffect(() => {
    const paper = el.current?.parentElement
    const host = el.current?.closest(".pk-design-stage")?.querySelector(".pk-design-over")
    setSel(picked && paper && host ? { host, paper: { w: paper.offsetWidth, h: paper.offsetHeight } } : null)
  }, [picked])
  const paperOf = (e: Element) => e.closest(".pk-design-paper")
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
    : mine
      ? {
          // the spread's own: a press selects it and starts no marquee; a drag moves it (M247)
          onPointerDown: (e: PointerEvent<HTMLDivElement>) => {
            if (e.button !== 0 || !selecting(e.currentTarget)) return
            e.stopPropagation()
            mine.onSelect()
            const paper = paperOf(e.currentTarget)
            if (paper) follow(e, paper, frame, (dx, dy) => movedBy(frame, dx, dy), mine.onPlace)
          },
          onDoubleClick: (e: MouseEvent<HTMLDivElement>) => {
            if (selecting(e.currentTarget)) mine.onEdit()
          },
          onContextMenu: (e: MouseEvent<HTMLDivElement>) => {
            e.preventDefault()
            e.stopPropagation()
            if (!selecting(e.currentTarget)) return
            mine.onSelect()
            mine.onMenu(e.clientX, e.clientY)
          },
        }
      : {}
  /** A press on a handle's hit square: the box sized by its drag. */
  const grab = (e: PointerEvent<HTMLDivElement>) => {
    const hit = e.target instanceof Element ? e.target.closest("[data-hit]")?.getAttribute("data-hit") : null
    const paper = el.current && paperOf(el.current)
    if (e.button !== 0 || !hit || !paper || !mine) return
    e.stopPropagation()
    e.preventDefault()
    follow(e, paper, frame, (dx, dy) => sizedBy(frame, hit, dx, dy), mine.onPlace)
  }
  const zoom = cam?.zoom ?? 1
  // a kept text is the spread's own frame: no master's tag, at rest or selected (M250)
  const shown = picked && mine && !mine.kept ? `changed from master ${mine.master}` : tag
  return (
    <div
      ref={el}
      className="pk-master-text"
      data-item={frame.id}
      data-side={item?.side}
      data-number={item?.number ? "" : undefined}
      data-master={tag ?? undefined}
      data-live={live ? "" : undefined}
      data-own={mine ? "" : undefined}
      data-kept={mine?.kept ? "" : undefined}
      data-picked={picked ? "" : undefined}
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
      {picked && sel
        ? createPortal(
            <div className="pk-master-text-sel" data-sel-item={frame.id} onPointerDown={grab}>
              <FrameOutline frame={frame} state="selected" />
              <Handles frame={frame} screen={{ w: frame.w * sel.paper.w * zoom, h: frame.h * sel.paper.h * zoom }} />
            </div>,
            sel.host,
          )
        : null}
      {shown === null ? null : <MasterTag text={shown} changed={picked} />}
    </div>
  )
}
