import { type ComponentType, type CSSProperties, type ReactNode, useCallback, useEffect, useMemo, useRef } from "react"
import { useState } from "react"
import { createPortal } from "react-dom"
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
import { changesOf, hiddenSentence, hide, idsOf, override, type SpreadChanges, thingOf } from "./changes"

/* A master's items on pages 7–8 in Design (rd-masters M12; Spec 4.5, hand-off 4.5, Studio `06`, `06d`, `49`):
   rd-design's whole Design demo as it is, its master items made live through `MasterItemContext`. The line under
   the pointer, a click's sentence, the item's menu at the pointer, Override (the menu or Ctrl Shift click) and Hide
   with the toast's `Undo`. Kit only: the product keeps its own. */

/** How long a click's sentence stands (hand-off 4.5). */
export const SAID_MS = 2500

export interface ItemDemoStart {
  /** The item drawn under the pointer as the scenario opens (MI02). */
  under?: string
  /** The item clicked as the scenario opens: its sentence stands (MI03). */
  said?: string
  /** The item whose menu is open as the scenario opens, at its middle (MI04). */
  menu?: string
  /** The item hidden as the scenario opens, its toast standing (MI08). */
  hide?: string
}

const SPREAD = spreadAt(FOCUS)
const DESIGN: DesignStart = { spread: FOCUS, views: DEFAULT_VIEWS }
const itemOf = (id: string | undefined) => SPREAD.items.find((i) => i.id === id)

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

/** A scenario's demo: the Design demo of pages 7–8 with its master's items live. */
export function itemDemo({ under, said: saidAt, menu: menuAt, hide: hideAt }: ItemDemoStart = {}): ComponentType<{
  start: BookStart
}> {
  return function ItemDemo() {
    const master = SPREAD.master ?? "A"
    const [changes, setChanges] = useState<SpreadChanges>(() => changesOf(SPREAD.items))
    const [menu, setMenu] = useState<{ item: MasterItemData; x: number; y: number } | null>(null)
    const [queue] = useState(() => new ToastQueue())
    // the status line stands where the Design table's own does (Table's `pk-table-status`: the table's top centre)
    const [said, setSaid] = useState<{ text: ReactNode; id: number; host: Element } | null>(null)
    const trayH = useTrayHeight("design")

    useEffect(() => {
      if (!said) return
      const t = setTimeout(() => setSaid(null), SAID_MS)
      return () => clearTimeout(t)
    }, [said])

    const say = useCallback((text: ReactNode) => {
      const host = document.querySelector(".pk-table")
      if (host) setSaid((s) => ({ text, id: (s?.id ?? 0) + 1, host }))
    }, [])

    const toOwn = useCallback(
      (item: MasterItemData) => {
        setChanges((c) => override(c, item.id))
        if (told.has(item.kind)) return
        told.add(item.kind)
        say(ownSentence(item, master))
      },
      [master, say],
    )

    const toHidden = useCallback(
      (item: MasterItemData) => {
        const was = changes
        setChanges(hide(was, item.id))
        queue.add({
          text: hiddenSentence(item, SPREAD.pages),
          action: { label: "Undo", onAction: () => setChanges(was) },
        })
      },
      [changes, queue],
    )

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
          const item = itemOf(menuAt)
          const box = document.querySelector(`.pk-master-item[data-item="${menuAt ?? ""}"]`)?.getBoundingClientRect()
          if (item && box) setMenu({ item, x: box.left + box.width / 2, y: box.top + box.height / 2 })
        })
      })
      return () => cancelAnimationFrame(raf)
    }, [master, say, toHidden])

    const live = useMemo<MasterItemLive>(
      () => ({
        hidden: idsOf(changes, "hidden"),
        own: idsOf(changes, "changed"),
        under,
        onSay: () => say(clickSentence(master)),
        onMenu: (item, x, y) => setMenu({ item, x, y }),
        onOverride: toOwn,
      }),
      [changes, master, say, toOwn],
    )

    const act = (command: ItemMenuCommand) => {
      if (!menu) return
      if (command === "override") toOwn(menu.item)
      else toHidden(menu.item)
    }

    const region = { "--pk-toast-bottom": `${String(trayH + ABOVE_TRAY.spread)}px` } as CSSProperties
    return (
      <MasterItemContext.Provider value={live}>
        <DesignDemo start={DESIGN} />
        {menu ? <ItemMenu at={menu} onAction={act} onClose={() => setMenu(null)} /> : null}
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
