import { type Dispatch, type SetStateAction, useEffect, useState } from "react"
import type { TableStatus } from "../../frame/Table/Table"
import { trayPhoto } from "./photos"
import type { DesignFrame } from "./spreads"
import type { DesignStart } from "./state"

/** Where the choice is remembered: per scenario, for the tab's life (as the view switches, `useViews`). */
const STORE = "pk-design-photos/"

function read(memo: string | undefined): boolean | null {
  if (memo === undefined) return null
  try {
    const raw = sessionStorage.getItem(STORE + memo)
    return raw === null ? null : raw === "1"
  } catch {
    return null
  }
}

/** `Show photos` / `Hide photos` in Design (Designer spec rd-design 4.8): the tray shown or one line, kept for the
 *  scenario in the kit's session. */
export function usePhotosShown(start: DesignStart, memo?: string) {
  const [shown, setShown] = useState(() => read(memo) ?? start.photos === true)
  useEffect(() => {
    if (memo === undefined) return
    try {
      sessionStorage.setItem(STORE + memo, shown ? "1" : "0")
    } catch {
      // a kit without storage forgets it; nothing else changes
    }
  }, [memo, shown])
  return [shown, setShown] as const
}

/** rd-book's Replace sentences (hand-off rd-design 4.7: an empty frame's last words `Esc leaves it empty`). */
const PLACING: TableStatus = {
  text: (
    <>
      Click a photo in the tray for this frame. <b>Esc</b> leaves it empty
    </>
  ),
  id: -2,
}
const REPLACING: TableStatus = {
  text: (
    <>
      Click a photo in the tray for this frame. <b>Esc</b> keeps this one
    </>
  ),
  id: -1,
}

interface Picking {
  /** The frame the photo is for. */
  id: string
  /** The photos were hidden when picking began: they hide again when it ends. */
  hide: boolean
}

export interface PickingArgs {
  start: DesignStart
  frames: readonly DesignFrame[]
  setFrames: Dispatch<SetStateAction<DesignFrame[]>>
  /** The one selected frame. */
  one: DesignFrame | undefined
  shown: boolean
  setShown: (shown: boolean) => void
  push: (name: string, step: { undo: () => void; redo: () => void }) => unknown
}

/** `Place photo…` and `Replace photo…` in Design (Designer spec rd-design 4.4, 4.8; hand-off 4.7): the photos shown,
 *  rd-book's sentence on the status line; a click on a tile puts that photo in the frame (one step of Undo) and ends
 *  it, Esc ends it. If the photos were hidden before, they hide again. */
export function usePicking({ start, frames, setFrames, one, shown, setShown, push }: PickingArgs) {
  const [picking, setPicking] = useState<Picking | null>(() =>
    start.picking && one ? { id: one.id, hide: false } : null,
  )
  const end = (p: Picking) => {
    if (p.hide) setShown(false)
    setPicking(null)
  }
  const begin = () => {
    if (!one || one.kind === "text") return
    setPicking({ id: one.id, hide: !shown })
    setShown(true)
  }
  const choose = (trayId: string) => {
    const before = picking ? frames.find((f) => f.id === picking.id) : undefined
    const photo = trayPhoto(trayId)
    if (!picking || !before || !photo) return
    const after: DesignFrame = { ...before, kind: "photo", photo }
    const set = (f: DesignFrame) => () => {
      setFrames((fs) => fs.map((x) => (x.id === f.id ? f : x)))
    }
    set(after)()
    push(before.photo ? "Replace photo" : "Place photo", { undo: set(before), redo: set(after) })
    end(picking)
  }
  // Esc ends it before the spread's own Esc (which lets the selection go)
  useEffect(() => {
    if (!picking) return
    const key = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return
      e.preventDefault()
      if (picking.hide) setShown(false)
      setPicking(null)
    }
    window.addEventListener("keydown", key, true)
    return () => {
      window.removeEventListener("keydown", key, true)
    }
  }, [picking, setShown])
  const kind = picking ? frames.find((f) => f.id === picking.id)?.kind : undefined
  return {
    picking: picking !== null,
    begin,
    choose,
    status: picking ? (kind === "empty" ? PLACING : REPLACING) : null,
  }
}
