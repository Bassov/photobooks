import { type PointerEvent as ReactPointerEvent, type RefObject, useCallback, useEffect, useLayoutEffect, useRef, useState } from "react"

/* The product's numbers (src/editor/camera.ts), copied: a key step, the wheel's gain per notch, and the limits as
   ratios of the fit (spec rd-frame 4.8). 100 % is the content's own size. */
const ZOOM_STEP = 1.25
const WHEEL_ZOOM_GAIN = Math.log(1.1) / 100
const MIN_FIT_RATIO = 0.25
const MAX_FIT_RATIO = 8
/** 400 % of the content's own size stays reachable when the fit is small (usePasteboardCamera's `physical × 4`). */
const MAX_ACTUAL = 4
/** A wheel in lines (Firefox) as pixels. */
const LINE_PX = 16

/** Room the fit keeps clear at the table's edges: top, right, bottom, left. */
export interface Insets {
  top: number
  right: number
  bottom: number
  left: number
}

export interface Point {
  x: number
  y: number
}

interface View {
  zoom: number
  x: number
  y: number
  /** At fit: the view follows the table's size; any zoom or pan clears it. */
  fitted: boolean
}

/** `grab`: the hand is held (Space) or taken (H); `grabbing`: it drags. */
export type Hand = "grab" | "grabbing" | null

export interface Camera {
  zoom: number
  x: number
  y: number
  fitted: boolean
  hand: Hand
  fitSpread: () => void
  actualSize: () => void
  /** Zoom by `step` (a factor) at `at` (table coordinates), else at the table's centre. */
  zoomBy: (step: number, at?: Point) => void
  /** The table's pointer handlers: a drag with the hand pans. */
  onPointerDown: (e: ReactPointerEvent<HTMLElement>) => void
  onPointerMove: (e: ReactPointerEvent<HTMLElement>) => void
  onPointerUp: (e: ReactPointerEvent<HTMLElement>) => void
}

export const STEP = ZOOM_STEP

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v))

/** A key the table answers is left to what has focus when that is a field or a control (Space presses a button). */
function busy(target: EventTarget | null): boolean {
  if (!(target instanceof Element)) return false
  return target.closest("input, textarea, select, [contenteditable=''], [contenteditable='true'], button, a[href], [role]") !== null
}

/** One axis of a pan: the content moves only when it is larger than the table, and never further off the table
 *  than it already stood when the drag began. */
function panAxis(start: number, delta: number, size: number, room: number): number {
  if (size <= room) return start
  return clamp(start + delta, Math.min(room - size, start), Math.max(0, start))
}

/** The camera of the table (spec rd-frame 4.8): zoom, offset and fit of `content` inside `table`; Ctrl + wheel and a
 *  pinch zoom at the pointer, `Ctrl +` and `Ctrl −` step at the centre, `Ctrl 0` fits; Space held or H (until V or
 *  Esc) gives the hand. `enabled` false: the content stands still and nothing answers. */
export function useCamera(
  table: RefObject<HTMLElement | null>,
  content: RefObject<HTMLElement | null>,
  insets: Insets,
  enabled: boolean,
  /** What stands on the table (a spread's id): a new one fits again and lets go of the hand. */
  turn?: unknown,
): Camera {
  const [view, setView] = useState<View>({ zoom: 1, x: 0, y: 0, fitted: true })
  const viewRef = useRef(view)
  viewRef.current = view
  const [hand, setHand] = useState<"space" | "h" | null>(null)
  const drag = useRef<{ id: number; px: number; py: number; x: number; y: number } | null>(null)
  const [dragging, setDragging] = useState(false)
  const { top, right, bottom, left } = insets

  const measure = useCallback(() => {
    const t = table.current
    const c = content.current
    if (!t || !c) return null
    const w = t.clientWidth
    const h = t.clientHeight
    const cw = c.offsetWidth
    const ch = c.offsetHeight
    const fit = Math.min((w - left - right) / cw, (h - top - bottom) / ch)
    return { w, h, cw, ch, fit, min: fit * MIN_FIT_RATIO, max: Math.max(fit * MAX_FIT_RATIO, MAX_ACTUAL) }
  }, [table, content, top, right, bottom, left])

  const fitSpread = useCallback(() => {
    const m = measure()
    if (!m || !(m.fit > 0)) return
    setView({
      zoom: m.fit,
      x: left + (m.w - left - right - m.cw * m.fit) / 2,
      y: top + (m.h - top - bottom - m.ch * m.fit) / 2,
      fitted: true,
    })
  }, [measure, top, right, bottom, left])

  const zoomTo = useCallback(
    (want: number, at?: Point) => {
      const m = measure()
      if (!m) return
      setView((v) => {
        const zoom = clamp(want, m.min, m.max)
        const p = at ?? { x: m.w / 2, y: m.h / 2 }
        const k = zoom / v.zoom
        return { zoom, x: p.x - (p.x - v.x) * k, y: p.y - (p.y - v.y) * k, fitted: false }
      })
    },
    [measure],
  )

  const zoomBy = useCallback((step: number, at?: Point) => zoomTo(viewRef.current.zoom * step, at), [zoomTo])
  const actualSize = useCallback(() => zoomTo(1), [zoomTo])

  // fit before the first paint, and again whenever the table or the content changes size while at fit
  useLayoutEffect(() => {
    if (!enabled) return
    fitSpread()
    const ro = new ResizeObserver(() => {
      if (viewRef.current.fitted) fitSpread()
    })
    if (table.current) ro.observe(table.current)
    if (content.current) ro.observe(content.current)
    return () => ro.disconnect()
  }, [enabled, fitSpread, table, content])

  // another spread on the same table: at fit again with the hand let go, as a table mounted anew would stand; at
  // fit already, the view stays (the content keeps its size, so no measure is needed)
  const turned = useRef(turn)
  useLayoutEffect(() => {
    if (Object.is(turned.current, turn)) return
    turned.current = turn
    setHand(null)
    drag.current = null
    setDragging(false)
    if (enabled && !viewRef.current.fitted) fitSpread()
  }, [turn, enabled, fitSpread])

  // Ctrl + wheel, and a pinch (the browser sends it as Ctrl + wheel), zoom at the pointer
  useEffect(() => {
    const t = table.current
    if (!enabled || !t) return
    const onWheel = (e: WheelEvent) => {
      if (!e.ctrlKey && !e.metaKey) return
      e.preventDefault()
      const dy = e.deltaMode === 1 ? e.deltaY * LINE_PX : e.deltaY
      if (!Number.isFinite(dy) || dy === 0) return
      const r = t.getBoundingClientRect()
      zoomBy(Math.exp(-dy * WHEEL_ZOOM_GAIN), { x: e.clientX - r.left, y: e.clientY - r.top })
    }
    t.addEventListener("wheel", onWheel, { passive: false })
    return () => t.removeEventListener("wheel", onWheel)
  }, [enabled, table, zoomBy])

  // the keys
  useEffect(() => {
    if (!enabled) return
    const onDown = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey) {
        if (e.altKey) return
        const k = e.key
        if (k === "0") fitSpread()
        else if (k === "+" || k === "=") zoomBy(ZOOM_STEP)
        else if (k === "-" || k === "_") zoomBy(1 / ZOOM_STEP)
        else return
        e.preventDefault()
        return
      }
      if (e.altKey || e.shiftKey) return
      if (e.code === "Space") {
        if (busy(e.target)) return
        e.preventDefault()
        if (!e.repeat) setHand((h) => h ?? "space")
      } else if (e.key === "h" || e.key === "H") {
        if (busy(e.target)) return
        setHand("h")
      } else if (e.key === "v" || e.key === "V" || e.key === "Escape") {
        setHand((h) => (h === "h" ? null : h))
      }
    }
    const onUp = (e: KeyboardEvent) => {
      if (e.code === "Space") setHand((h) => (h === "space" ? null : h))
    }
    const onBlur = () => setHand((h) => (h === "space" ? null : h))
    window.addEventListener("keydown", onDown)
    window.addEventListener("keyup", onUp)
    window.addEventListener("blur", onBlur)
    return () => {
      window.removeEventListener("keydown", onDown)
      window.removeEventListener("keyup", onUp)
      window.removeEventListener("blur", onBlur)
    }
  }, [enabled, fitSpread, zoomBy])

  const onPointerDown = useCallback(
    (e: ReactPointerEvent<HTMLElement>) => {
      if (!enabled || hand === null || e.button !== 0) return
      e.preventDefault()
      e.currentTarget.setPointerCapture(e.pointerId)
      const v = viewRef.current
      drag.current = { id: e.pointerId, px: e.clientX, py: e.clientY, x: v.x, y: v.y }
      setDragging(true)
    },
    [enabled, hand],
  )

  const onPointerMove = useCallback(
    (e: ReactPointerEvent<HTMLElement>) => {
      const d = drag.current
      if (!d || d.id !== e.pointerId) return
      const m = measure()
      if (!m) return
      setView((v) => {
        const x = panAxis(d.x, e.clientX - d.px, m.cw * v.zoom, m.w)
        const y = panAxis(d.y, e.clientY - d.py, m.ch * v.zoom, m.h)
        if (x === v.x && y === v.y) return v
        return { ...v, x, y, fitted: false }
      })
    },
    [measure],
  )

  const onPointerUp = useCallback((e: ReactPointerEvent<HTMLElement>) => {
    const d = drag.current
    if (!d || d.id !== e.pointerId) return
    drag.current = null
    setDragging(false)
  }, [])

  return {
    ...view,
    hand: hand === null ? null : dragging ? "grabbing" : "grab",
    fitSpread,
    actualSize,
    zoomBy,
    onPointerDown,
    onPointerMove,
    onPointerUp,
  }
}
