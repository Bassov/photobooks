import { createElement, Fragment, type ReactNode, useEffect, useRef, useState } from "react"
import type { TableStatus } from "../../frame/Table/Table"
import type { GuideGrab } from "../types"
import { DRAG_START_PX } from "./drag"
import { type Box, dropsGuide, guideAt, guideWords } from "./guides"
import type { DesignGuide, DesignSpread } from "./spreads"
import type { DesignStart } from "./state"
import type { Push } from "./useHistory"

/** What a press took: a guide on the spread, or a ruler a new guide is pulled out of (`v`: the left ruler gives an
 *  upright guide; `h`: the top ruler a lying one). */
export type { GuideGrab } from "../types"

/** How long the line takes to leave after the gesture (spec rd-frame 4.1, `--t-move`); how long a note stands. */
const OUT_MS = 240
const NOTE_MS = 2500

const boxOf = (r: DOMRect): Box => ({ left: r.left, top: r.top, right: r.right, bottom: r.bottom })

const sentence = (g: Pick<DesignGuide, "axis" | "at">): ReactNode => {
  const w = guideWords(g)
  return createElement(Fragment, null, w.lead, createElement("b", null, w.mm), w.tail)
}

/** The guides of the spread in the kit (Designer spec rd-design 4.10; rd-frame's guide in hand and sentence): a
 *  press on a ruler pulls a new guide out at once, a press on a guide moves it after 3 px; the status line says
 *  where it stands while it is in hand; let go over its ruler or outside the table and it is gone. A master's guide
 *  does not move: a drag shows `Guide locked` for 2.5 s. Esc, a lost pointer and the window's blur give the guide
 *  back. Nothing snaps here (D5). Each gesture let go is one step of Undo (spec 4.10): a guide pulled out stays as
 *  `Add guide`, one moved as `Move guide`, one let go over its ruler or outside the table as `Delete guide`; a new
 *  guide let go at once over its ruler was never there and is no step. A guide pulled out of a ruler calls `show` at
 *  the first move of the pull, so the guides are on while it is carried (demo-behaviour 3.4); that switch is not part
 *  of the `Add guide` step. */
export function useGuides(start: DesignStart, spread: DesignSpread, push: Push, show?: () => void) {
  const [guides, setGuides] = useState<DesignGuide[]>(() => [...spread.guides, ...(start.guides ?? [])])
  const [hand, setHand] = useState<DesignGuide["axis"] | null>(null)
  const [status, setStatus] = useState<(TableStatus & { id: number }) | null>(null)
  const running = useRef<AbortController | null>(null)
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)
  const made = useRef(0)

  useEffect(
    () => () => {
      running.current?.abort()
      clearTimeout(timer.current)
    },
    [],
  )

  const leave = (after: number) => {
    clearTimeout(timer.current)
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches
    timer.current = setTimeout(() => {
      setStatus((s) => (s ? { ...s, out: true } : s))
      timer.current = setTimeout(() => setStatus((s) => (s?.out ? null : s)), still ? 0 : OUT_MS)
    }, after)
  }
  /** A line standing takes the new words at once; one leaving or gone comes in afresh. */
  const say = (text: ReactNode) => {
    clearTimeout(timer.current)
    setStatus((s) => (s && !s.out ? { ...s, text } : { text, id: (s?.id ?? 0) + 1 }))
  }

  /** A master's guide: it stays; a drag past 3 px says so for 2.5 s. */
  const lockedDrag = (x0: number, y0: number) => {
    const ac = new AbortController()
    running.current = ac
    const move = (e: PointerEvent) => {
      if (Math.hypot(e.clientX - x0, e.clientY - y0) < DRAG_START_PX) return
      ac.abort()
      say("Guide locked")
      leave(NOTE_MS)
    }
    const opts = { signal: ac.signal }
    window.addEventListener("pointermove", move, opts)
    window.addEventListener("pointerup", () => ac.abort(), opts)
    window.addEventListener("pointercancel", () => ac.abort(), opts)
  }

  /** The steps' ways back and on: a guide put (back) at its place in the list, taken away, or set at `at`. */
  const put = (g: DesignGuide, index: number) => {
    setGuides((gs) => (gs.some((x) => x.id === g.id) ? gs : [...gs.slice(0, index), g, ...gs.slice(index)]))
  }
  const take = (id: string) => {
    setGuides((gs) => gs.filter((g) => g.id !== id))
  }
  const setAt = (id: string, at: number) => {
    setGuides((gs) => gs.map((g) => (g.id === id ? { ...g, at } : g)))
  }

  /** A press on a guide or a ruler: where (client px), the paper's box on the screen and the Design table. */
  const grab = (what: GuideGrab, x0: number, y0: number, paper: DOMRect, root: HTMLElement) => {
    running.current?.abort()
    const p = boxOf(paper)
    let id: string
    let axis: DesignGuide["axis"]
    let from: number | null
    let last: number
    let index: number
    if ("ruler" in what) {
      axis = what.ruler
      made.current += 1
      id = `new-${String(made.current)}`
      from = null
      last = guideAt(axis, x0, y0, p)
      index = guides.length
      const g: DesignGuide = { id, axis, at: last }
      setGuides((gs) => [...gs, g])
    } else {
      index = guides.findIndex((x) => x.id === what.guide)
      const g = guides[index]
      if (!g) return
      id = g.id
      axis = g.axis
      from = g.at
      last = g.at
      if (g.locked) {
        lockedDrag(x0, y0)
        return
      }
    }
    const ac = new AbortController()
    running.current = ac
    let started = from === null
    if (started) {
      setHand(axis)
      say(sentence({ axis, at: guideAt(axis, x0, y0, p) }))
    }

    const end = () => {
      ac.abort()
      if (running.current === ac) running.current = null
      setHand(null)
      if (started) leave(0)
    }
    const giveBack = () => {
      setGuides((gs) => (from === null ? gs.filter((g) => g.id !== id) : gs.map((g) => (g.id === id ? { ...g, at: from } : g))))
      end()
    }
    let carried = false
    const move = (e: PointerEvent) => {
      if (from === null && !carried) {
        carried = true
        show?.()
      }
      if (!started) {
        if (Math.hypot(e.clientX - x0, e.clientY - y0) < DRAG_START_PX) return
        started = true
        setHand(axis)
      }
      const d = guideAt(axis, e.clientX, e.clientY, p) - guideAt(axis, x0, y0, p)
      const at = from === null ? guideAt(axis, e.clientX, e.clientY, p) : from + d
      last = at
      setAt(id, at)
      say(sentence({ axis, at }))
    }
    const up = (e: PointerEvent) => {
      if (started) {
        const view = root.querySelector(".pk-table-view")?.getBoundingClientRect()
        const ruler = root.querySelector(`[data-ruler="${axis}"]`)?.getBoundingClientRect()
        const gone = view !== undefined && dropsGuide(e.clientX, e.clientY, boxOf(view), ruler ? boxOf(ruler) : null)
        if (gone) take(id)
        step(gone)
      }
      end()
    }
    /** The gesture let go as one step of Undo (spec 4.10). */
    const step = (gone: boolean) => {
      const at = last
      if (from === null) {
        if (gone) return
        const g: DesignGuide = { id, axis, at }
        push("Add guide", { undo: () => take(id), redo: () => put(g, index) })
        return
      }
      const was: DesignGuide = { id, axis, at: from }
      if (gone) {
        push("Delete guide", { undo: () => put(was, index), redo: () => take(id) })
        return
      }
      if (at === from) return
      push("Move guide", { undo: () => setAt(id, was.at), redo: () => setAt(id, at) })
    }
    const key = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return
      e.preventDefault()
      e.stopPropagation()
      giveBack()
    }
    const opts = { signal: ac.signal }
    window.addEventListener("pointermove", move, opts)
    window.addEventListener("pointerup", up, opts)
    window.addEventListener("pointercancel", giveBack, opts)
    window.addEventListener("blur", giveBack, opts)
    window.addEventListener("keydown", key, { ...opts, capture: true })
  }

  return { guides, hand, status, grab }
}
