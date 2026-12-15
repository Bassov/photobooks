import { useEffect, useMemo, useRef, useState } from "react"
import { MOVE_MS } from "../Flatplan/take"
import type { Spread } from "./book"
import { customOf } from "./custom"
import { type Frame, type Layout, LAYOUTS } from "./layouts"

/* The layouts in the bar under the spread, live (hand-off 4.6, `33` row 3; Designer spec rd-book §6 B10): the
   layouts that suit the spread's photos, the one kept and the one under the pointer. The spread shows the one
   under the pointer at once and goes back when the pointer leaves; a click keeps it. Shuffle takes the next that
   suits and the photos move to their new frames in 240 ms on the spring; `S` and `Shift ]` step on, `Shift [`
   back. Kit only: which layouts suit is the Studio engine's answer for the sample's photos, as sample data. */

const L = (x: number, y: number, w: number, h: number): Frame => ({ x: x / 2, y, w: w / 2, h })
const R = (x: number, y: number, w: number, h: number): Frame => ({ x: 0.5 + x / 2, y, w: w / 2, h })
const S = (x: number, y: number, w: number, h: number): Frame => ({ x, y, w, h })

/** The engine's layouts the sheet's ten do not hold (Studio `33` row 3: their names; frames drawn here). */
export const MORE_LAYOUTS: readonly Layout[] = [
  {
    id: "three-and-one",
    name: "Three and one",
    frames: [L(0.12, 0.1, 0.76, 0.24), L(0.12, 0.38, 0.76, 0.24), L(0.12, 0.66, 0.76, 0.24), R(0.1, 0.1, 0.8, 0.8)],
  },
  {
    id: "four-on-a-line",
    name: "Four on a line",
    frames: [S(0.04, 0.3, 0.205, 0.4), S(0.275, 0.3, 0.205, 0.4), S(0.52, 0.3, 0.205, 0.4), S(0.755, 0.3, 0.205, 0.4)],
  },
  { id: "full-page-one", name: "Full page + one", frames: [L(0, 0, 1, 1), R(0.2, 0.12, 0.6, 0.76)] },
]

const ALL = [...LAYOUTS, ...MORE_LAYOUTS]
function byId(id: string): Layout {
  const found = ALL.find((l) => l.id === id)
  if (!found) throw new Error(`no layout ${id}`)
  return found
}

/** The sample's photos and what suits them (the engine's `layoutsFor`, best first): pages 7–8's four photos
 *  three ways; a full page and one photo only one way. */
const FAMILIES: readonly (readonly string[])[] = [["hero-grid", "three-and-one", "four-on-a-line"], ["full-page-one"]]

/** The layouts that suit a spread on `layout`: its family, else up to three of the ten with as many frames. */
export function fittingFor(layout: Layout): readonly Layout[] {
  const family = FAMILIES.find((f) => f.includes(layout.id))
  if (family) return family.map(byId)
  const same = LAYOUTS.filter((l) => l.id !== layout.id && l.frames.length === layout.frames.length)
  return [layout, ...same].slice(0, 3)
}

/** The layouts that suit `photos` photographs (Designer spec rd-book-1 2.2, by their count): none for none; the
 *  sample's family for four; else up to three of the ten with exactly as many frames, in the sheet's order. */
export function suiting(photos: number): readonly Layout[] {
  if (photos === 0) return []
  if (photos === 4) return (FAMILIES[0] ?? []).map(byId)
  return LAYOUTS.filter((l) => l.frames.length === photos).slice(0, 3)
}

/** The bar's row for `spread` with `kept` (rd-book-1 2.2). A Custom spread with nothing taken: its own arrangement
 *  first (pressed), two layouts that suit beside it; a layout taken: that layout and the ones that suit, no
 *  `Custom` tile (Undo is the way back). A spread that is not Custom: `fittingFor`, as accepted. */
export function rowFor(spread: Spread, kept: Layout): readonly Layout[] {
  // a spread with no photo frame (the sample's 1–2, 109–110): no tile, Shuffle off, `All layouts` (rd-demo-book 4);
  // once a layout with frames is taken there (photos dropped on it), its row is that layout's
  if (spread.layout.frames.length === 0) return kept.frames.length === 0 ? [] : fittingFor(kept)
  const custom = customOf(spread)
  if (!custom) return fittingFor(spread.layout)
  const fit = suiting(spread.photos.filter((p) => p !== null).length)
  if (kept.id === spread.layout.id) return [custom, ...fit.slice(0, 2)]
  if (fit.some((l) => l.id === kept.id) || kept.id.startsWith("contact-")) return fit
  return [kept, ...fit].slice(0, 3)
}

export { MOVE_MS }

const isField = (t: EventTarget | null) =>
  t instanceof HTMLElement && (t.isContentEditable || t.closest("input, textarea, select") !== null)

export interface LayoutsStart {
  /** A layout drawn under the pointer as the scenario opens (LS01); the first real move hands over. */
  hovered?: string
}

/** `live`: the keys work (Arrange, the spread on the table). `kept`: the layout the spread has (Arrange keeps it,
 *  with Undo). `onKeep`: a layout of the bar kept (`keep`) or shuffled to (`shuffle`). `row`: the bar's layouts
 *  when the caller has its own (a single page's, `singleBook.ts` `pageRow`); `rowFor` when left out. */
export function useLayouts(
  spread: Spread,
  live: boolean,
  start: LayoutsStart,
  kept: Layout,
  onKeep: (layout: Layout, how: "keep" | "shuffle") => void,
  row?: readonly Layout[],
) {
  const fitting = useMemo(() => row ?? rowFor(spread, kept), [row, spread, kept])
  const [preview, setPreview] = useState<string | null>(start.hovered ?? null)
  const [forced, setForced] = useState(start.hovered ?? null)
  const [moving, setMoving] = useState(false)
  const timer = useRef(0)
  const find = (id: string) => fitting.find((l) => l.id === id) ?? byId(id)

  const keep = (id: string) => {
    if (id !== kept.id) onKeep(find(id), "keep")
  }
  const step = (by: 1 | -1) => {
    const n = fitting.length
    if (n < 2) return
    const i = fitting.findIndex((l) => l.id === kept.id)
    const next = fitting[(i + by + n) % n]
    if (!next) return
    setPreview(null)
    setMoving(true)
    window.clearTimeout(timer.current)
    timer.current = window.setTimeout(() => setMoving(false), MOVE_MS)
    onKeep(next, "shuffle")
  }
  const hover = (id: string, on: boolean) => setPreview((p) => (on ? id : p === id ? null : p))

  // the drawn hover stays while the pointer is on that thumb; anywhere else it goes
  useEffect(() => {
    if (forced === null) return
    const onMove = (e: PointerEvent) => {
      if (e.target instanceof Element && e.target.closest(`[data-layout-thumb="${forced}"]`)) return
      setForced(null)
      setPreview((p) => (p === forced ? null : p))
    }
    window.addEventListener("pointermove", onMove)
    return () => window.removeEventListener("pointermove", onMove)
  }, [forced])

  const stepRef = useRef(step)
  useEffect(() => {
    stepRef.current = step
  })
  useEffect(() => {
    if (!live) return
    const onKey = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey || e.repeat || isField(e.target)) return
      if (e.code === "KeyS" && !e.shiftKey) stepRef.current(1)
      else if (e.code === "BracketRight" && e.shiftKey) stepRef.current(1)
      else if (e.code === "BracketLeft" && e.shiftKey) stepRef.current(-1)
      else return
      e.preventDefault()
    }
    window.addEventListener("keydown", onKey)
    return () => window.removeEventListener("keydown", onKey)
  }, [live])
  useEffect(() => () => window.clearTimeout(timer.current), [])

  // a spread as the engine planned it has a layout of its own, not one of the sheet's
  const shown = preview === null ? kept : preview === spread.layout.id ? spread.layout : find(preview)
  return { fitting, kept: kept.id, previewing: preview !== null, shown, forced, moving, keep, hover, shuffle: () => step(1) }
}
