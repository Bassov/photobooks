import { type ComponentType, type CSSProperties, type ReactNode, useCallback, useEffect, useMemo, useRef } from "react"
import { useState } from "react"
import { createPortal } from "react-dom"
import type { Frame } from "../../book/demo/layouts"
import { FOCUS } from "../../book/demo/book"
import type { BookStart } from "../../book/demo/BookDemo"
import { DesignDemo } from "../../design/demo/DesignDemo"
import { type MasterItemData, spreadAt } from "../../design/demo/spreads"
import { DEFAULT_VIEWS, type DesignStart } from "../../design/demo/state"
import { type MasterItemLive, MasterItemContext } from "../../design/MasterItem/live"
import { ABOVE_TRAY, useTrayHeight } from "../../frame/Tray/TrayFrameDemo"
import { StatusLine } from "../../ui/StatusLine/StatusLine"
import { ToastQueue, ToastRegion } from "../../ui/ToastRegion/ToastRegion"
import { ItemMenu, type ItemMenuCommand } from "../ItemMenu/ItemMenu"
import { ChangedPanel } from "./ChangedPanel"
import { changesOf, hiddenSentence, hide, idsOf, override, reset, type SpreadChanges, thingOf } from "./changes"

/* A master's items on pages 7–8 in Design (rd-masters M12, M13; Spec 4.5, hand-off 4.5, Studio `06`, `06d`, `06e`,
   `49`): rd-design's whole Design demo as it is, its master items made live through `MasterItemContext`. The line
   under the pointer, a click's sentence, the item's menu at the pointer, Override (the menu or Ctrl Shift click)
   and Hide with the toast's `Undo`. Overridden, the item is the spread's own and selected (M13): its 2 px line and
   handles, its tag spelled out, its panel in the inspector's slot (which rd-design's demo leaves empty while none
   of its frames is selected) and its menu (`Edit text`, `Reset to master`, `Hide on this spread`); Del hides it,
   Enter and a double click type in its panel's field, Esc or a press elsewhere on the table lets it go. Kit
   only: the product keeps its own. */

/** How long a click's sentence stands (hand-off 4.5). */
export const SAID_MS = 2500

/** The camera's Ctrl + wheel gain per pixel (rd-frame `useCamera`, the product's numbers). */
const WHEEL_GAIN = Math.log(1.1) / 100

export interface ItemDemoStart {
  /** The item drawn under the pointer as the scenario opens (MI02). */
  under?: string
  /** The item clicked as the scenario opens: its sentence stands (MI03). */
  said?: string
  /** The item whose menu is open as the scenario opens, at its middle (MI04, MI06). */
  menu?: string
  /** The item hidden as the scenario opens, its toast standing (MI08). */
  hide?: string
  /** The item overridden as the scenario opens, selected, its sentence standing (MI05, MI06). */
  own?: string
  /** With `own`: let go again, the changed item at rest (MI07). */
  rest?: boolean
  /** The zoom the scenario opens at (the bar's per cent), the `own` item's left top at `at` (window px): `06e`. */
  zoom?: { percent: number; at: { x: number; y: number } }
}

const SPREAD = spreadAt(FOCUS)
const DESIGN: DesignStart = { spread: FOCUS, views: DEFAULT_VIEWS }
const itemOf = (id: string | null | undefined) => SPREAD.items.find((i) => i.id === id)
const itemEl = (id: string) => document.querySelector(`.pk-master-item[data-item="${id}"]`)

/** The kinds of thing whose Override sentence was said this kit session: it is said once a kind (Spec 4.5). */
const told = new Set<MasterItemData["kind"]>()

const clickSentence = (master: string) => (
  <>
    Right-click to change this on the spread. It comes from <b>master {master}</b>
  </>
)
const ownSentence = (item: MasterItemData, master: string) => (
  <>
    This {thingOf(item).toLowerCase()} is the spread’s own now. <b>Master {master}</b> no longer changes it
  </>
)

/** A key the page answers is left to what has focus when that is a field or a control. */
const typedIn = (target: EventTarget | null) =>
  target instanceof Element &&
  target.closest("input, textarea, select, [contenteditable=''], [contenteditable='true'], button, [role='menu']") !==
    null

/** The Esc this demo sends itself; its own key handler lets it pass. */
const sent = new WeakSet<Event>()

/** One selection on the spread: a changed item selected lets go of rd-design's frames, by the Esc that does it
 *  there (rd-design 4.1; the demo keeps its selection to itself). */
function letGoOfFrames() {
  const table = document.querySelector(".pk-design-table")
  if (!table || !document.querySelector("[data-frame][data-selected]")) return
  const esc = new KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true })
  sent.add(esc)
  table.dispatchEvent(esc)
}

/** The item's box as fractions of the spread (its panel's X, Y, W, H). */
function boxOf(id: string): Frame | null {
  const el = itemEl(id)
  const paper = el?.closest(".pk-design-paper")
  if (!el || !paper) return null
  const r = el.getBoundingClientRect()
  const p = paper.getBoundingClientRect()
  return { x: (r.left - p.left) / p.width, y: (r.top - p.top) / p.height, w: r.width / p.width, h: r.height / p.height }
}

/** Zooms the table to `percent` with the item's left top at `at`: one Ctrl + wheel step at the point that stays
 *  (the camera zooms at the pointer: `p + (h − p)·k = at` for the item's left top `h`). */
function zoomTo(id: string, percent: number, at: { x: number; y: number }) {
  const view = document.querySelector(".pk-table-view")
  const stage = document.querySelector<HTMLElement>(".pk-design-stage")
  const r = itemEl(id)?.getBoundingClientRect()
  const zoom = parseFloat(stage?.style.getPropertyValue("--pk-zoom") ?? "")
  if (!view || !r || !(zoom > 0)) return
  const k = percent / 100 / zoom
  if (Math.abs(k - 1) < 1e-6) return
  // a mouse event's client point is whole pixels: rounded, the left top lands within |1 − k| / 2 px of `at`
  const px = Math.round((at.x - k * r.left) / (1 - k))
  const py = Math.round((at.y - k * r.top) / (1 - k))
  view.dispatchEvent(
    new WheelEvent("wheel", { ctrlKey: true, deltaY: -Math.log(k) / WHEEL_GAIN, clientX: px, clientY: py, cancelable: true }),
  )
}

/** A scenario's demo: the Design demo of pages 7–8 with its master's items live. */
export function itemDemo(start: ItemDemoStart = {}): ComponentType<{
  start: BookStart
}> {
  const { under, said: saidAt, menu: menuAt, hide: hideAt, own: ownAt, rest, zoom } = start
  return function ItemDemo() {
    const master = SPREAD.master ?? "A"
    const [changes, setChanges] = useState<SpreadChanges>(() => {
      const c = changesOf(SPREAD.items)
      return ownAt ? override(c, ownAt) : c
    })
    const [selected, setSelected] = useState<string | null>(ownAt && !rest ? ownAt : null)
    const [menu, setMenu] = useState<{ item: MasterItemData; x: number; y: number } | null>(null)
    const [queue] = useState(() => new ToastQueue())
    // the status line stands where the Design table's own does (Table's `pk-table-status`: the table's top centre)
    const [said, setSaid] = useState<{ text: ReactNode; id: number; host: Element } | null>(null)
    // the inspector's slot (EditorFrame's `pk-frame-insp`) and the selected item's box, read once it is drawn
    const [insp, setInsp] = useState<Element | null>(null)
    const [box, setBox] = useState<Frame | null>(null)
    const trayH = useTrayHeight("design")
    const own = useMemo(() => idsOf(changes, "changed"), [changes])
    const picked = selected !== null && own.has(selected) ? itemOf(selected) : undefined

    useEffect(() => {
      if (!said) return
      const t = setTimeout(() => setSaid(null), SAID_MS)
      return () => clearTimeout(t)
    }, [said])

    useEffect(() => {
      setInsp(document.querySelector(".pk-frame-insp"))
    }, [])

    useEffect(() => {
      setBox(picked ? boxOf(picked.id) : null)
    }, [picked])

    const say = useCallback((text: ReactNode) => {
      const host = document.querySelector(".pk-table")
      if (host) setSaid((s) => ({ text, id: (s?.id ?? 0) + 1, host }))
    }, [])

    /** Override's sentence, once a kind of thing a kit session. */
    const tell = useCallback(
      (item: MasterItemData) => {
        if (told.has(item.kind)) return
        told.add(item.kind)
        say(ownSentence(item, master))
      },
      [master, say],
    )

    const toOwn = useCallback(
      (item: MasterItemData) => {
        setChanges((c) => override(c, item.id))
        setSelected(item.id)
        tell(item)
      },
      [tell],
    )

    const toHidden = useCallback(
      (item: MasterItemData) => {
        const was = changes
        setChanges(hide(was, item.id))
        setSelected((s) => (s === item.id ? null : s))
        queue.add({
          text: hiddenSentence(item, SPREAD.pages),
          action: { label: "Undo", onAction: () => setChanges(was) },
        })
      },
      [changes, queue],
    )

    /** Reset to master: the master's item back, the selection let go, nothing said (Spec 4.5). */
    const toMaster = useCallback((item: MasterItemData) => {
      setChanges((c) => reset(c, item.id))
      setSelected(null)
    }, [])

    /** Typed in: the panel's field takes the keys (the page types in rd-design's frames only). */
    const edit = useCallback(() => {
      requestAnimationFrame(() => {
        document.querySelector<HTMLElement>(".pk-frame-insp [role='textbox']")?.focus()
      })
    }, [])

    // a scenario's state, once the surface is laid out (StrictMode runs effects twice)
    const done = useRef(false)
    useEffect(() => {
      if (done.current) return
      done.current = true
      const hidden = itemOf(hideAt)
      if (hidden) toHidden(hidden)
      let raf = requestAnimationFrame(() => {
        raf = requestAnimationFrame(() => {
          if (saidAt) say(clickSentence(master))
          const owned = itemOf(ownAt)
          if (owned && !rest) tell(owned)
          // the head's left edge hangs on its type's width (it is set from its right end): zoom once it is in
          if (owned && zoom)
            void document.fonts.ready.then(() => {
              zoomTo(owned.id, zoom.percent, zoom.at)
            })
          const item = itemOf(menuAt)
          const at = itemEl(menuAt ?? "")?.getBoundingClientRect()
          if (item && at) setMenu({ item, x: at.left + at.width / 2, y: at.top + at.height / 2 })
        })
      })
      return () => cancelAnimationFrame(raf)
    }, [master, say, tell, toHidden])

    // the selected changed item: Del hides it, Enter types in, Esc or a press elsewhere on the table lets it go
    useEffect(() => {
      if (!picked) return
      const key = (e: KeyboardEvent) => {
        if (sent.has(e) || e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey || menu || typedIn(e.target)) return
        if (e.key === "Delete" || e.key === "Backspace") toHidden(picked)
        else if (e.key === "Enter") edit()
        else if (e.key === "Escape") setSelected(null)
        else return
        e.preventDefault()
      }
      const press = (e: PointerEvent) => {
        const t = e.target
        if (!(t instanceof Element) || !t.closest(".pk-frame-table")) return
        if (t.closest(`[data-item="${picked.id}"], [data-sel-item="${picked.id}"], .pk-spreadbar, .pk-toast`)) return
        setSelected(null)
      }
      window.addEventListener("keydown", key)
      window.addEventListener("pointerdown", press, { capture: true })
      return () => {
        window.removeEventListener("keydown", key)
        window.removeEventListener("pointerdown", press, { capture: true })
      }
    }, [picked, menu, toHidden, edit])

    const live = useMemo<MasterItemLive>(
      () => ({
        hidden: idsOf(changes, "hidden"),
        own,
        under,
        onSay: () => say(clickSentence(master)),
        onMenu: (item, x, y) => setMenu({ item, x, y }),
        onOverride: toOwn,
        master,
        selected,
        onSelect: (item) => {
          letGoOfFrames()
          setSelected(item.id)
        },
        onEdit: edit,
      }),
      [changes, own, master, say, toOwn, selected, edit],
    )

    const act = (command: ItemMenuCommand) => {
      if (!menu) return
      if (command === "override") toOwn(menu.item)
      else if (command === "reset") toMaster(menu.item)
      else if (command === "edit") edit()
      else toHidden(menu.item)
    }

    const region = { "--pk-toast-bottom": `${String(trayH + ABOVE_TRAY.spread)}px` } as CSSProperties
    return (
      <MasterItemContext.Provider value={live}>
        <DesignDemo start={DESIGN} />
        {menu ? (
          <ItemMenu
            kind={own.has(menu.item.id) ? "changed" : "master"}
            at={menu}
            onAction={act}
            onClose={() => setMenu(null)}
          />
        ) : null}
        {picked && box && insp
          ? createPortal(
              <ChangedPanel
                key={picked.id}
                item={picked}
                box={box}
                pages={SPREAD.pages}
                master={master}
                host={insp}
                onReset={() => toMaster(picked)}
                onHide={() => toHidden(picked)}
              />,
              insp,
            )
          : null}
        <ToastRegion queue={queue} style={region} />
        {said
          ? createPortal(
              <StatusLine key={said.id} className="pk-table-status">
                {said.text}
              </StatusLine>,
              said.host,
            )
          : null}
      </MasterItemContext.Provider>
    )
  }
}
