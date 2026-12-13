import { type CSSProperties, type DOMAttributes, type RefObject, useCallback, useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore } from "react"
import { createPortal } from "react-dom"
import { useLandmark } from "react-aria"
import { Toast } from "../Toast/Toast"
import type { QueuedToast, ToastQueue } from "./toastQueue"
import "./ToastRegion.css"

export { ToastQueue, toastKey, UNDO_KEY } from "./toastQueue"
export type { QueuedToast, ToastContent } from "./toastQueue"

export interface ToastRegionProps {
  queue: ToastQueue
  /** Stands in place (a card's specimen): no portal, no landmark, no clocks stopped by the pointer. */
  isStatic?: boolean
  /** A stage sets `--pk-toast-bottom` here (default 26px: above the window's edge). */
  style?: CSSProperties
}

interface Row {
  t: QueuedToast
  leaving: boolean
}

/** The toasts of a window (rd-foundation-1 section 3): a centred column at the bottom, 8 px apart, the newest
 *  lowest; at most three stand, the rest wait. A landmark ("Notifications") reached with F6. */
export function ToastRegion({ queue, isStatic, style }: ToastRegionProps) {
  const visible = useSyncExternalStore(queue.subscribe, queue.getSnapshot, queue.getSnapshot)
  const [rows, setRows] = useState<Row[]>(() => visible.map((t) => ({ t, leaving: false })))

  useLayoutEffect(() => {
    setRows((prev) => {
      const ids = new Set(visible.map((t) => t.id))
      const replaced = new Set(visible.flatMap((t) => (t.replaces === undefined ? [] : [t.replaces])))
      const next: Row[] = visible.map((t) => ({ t, leaving: false }))
      prev.forEach((r, i) => {
        if (ids.has(r.t.id) || replaced.has(r.t.id)) return
        next.splice(Math.min(i, next.length), 0, { t: r.t, leaving: true })
      })
      return next
    })
  }, [visible])

  // a toast that leaves fades over --t-state, then gives its place up (the rest close up)
  const leaving = rows.filter((r) => r.leaving).map((r) => r.t.id)
  const leavingKey = leaving.join(",")
  useEffect(() => {
    if (leaving.length === 0) return
    const gone = new Set(leaving)
    const timer = setTimeout(
      () => setRows((prev) => prev.filter((r) => !(r.leaving && gone.has(r.t.id)))),
      reducedMotion() ? 0 : ms("--t-state", 120),
    )
    return () => clearTimeout(timer)
    // keyed by the ids that leave, not by the array
  }, [leavingKey])

  // nothing stands: no pointer or focus can be in the column any more
  useEffect(() => {
    if (rows.length === 0) queue.resume()
  }, [rows.length, queue])

  if (rows.length === 0) return null
  if (isStatic) return <Column queue={queue} rows={rows} isStatic style={style} />
  return createPortal(<LiveColumn queue={queue} rows={rows} style={style} />, document.body)
}

interface ColumnProps {
  queue: ToastQueue
  rows: Row[]
  isStatic?: boolean | undefined
  style?: CSSProperties | undefined
}

/** The window's column is a landmark: F6 reaches it (and so the action of a toast). */
function LiveColumn(props: ColumnProps) {
  const ref = useRef<HTMLDivElement>(null)
  // F6 lands on the newest toast's action (the lowest one that has one), else on the column itself
  const focus = useCallback(() => {
    const el = ref.current
    if (!el) return
    const acts = el.querySelectorAll<HTMLElement>(".pk-toast:not([data-exiting]) button")
    const act = acts[acts.length - 1]
    if (act) act.focus()
    else {
      el.tabIndex = -1
      el.focus()
    }
  }, [])
  const { landmarkProps } = useLandmark({ role: "region", "aria-label": "Notifications", focus }, ref)
  return <Column {...props} columnRef={ref} landmarkProps={landmarkProps} />
}

function Column({
  queue,
  rows,
  isStatic,
  style,
  columnRef,
  landmarkProps,
}: ColumnProps & { columnRef?: RefObject<HTMLDivElement | null>; landmarkProps?: DOMAttributes<HTMLDivElement> }) {
  const hover = useRef(false)
  const focus = useRef(false)
  const tops = useRef(new Map<number, number>())
  const els = useRef(new Map<number, HTMLElement>())

  // the rest close up in --t-move (--ease-out); reduced motion: at once
  useLayoutEffect(() => {
    const still = reducedMotion()
    const next = new Map<number, number>()
    for (const [id, el] of els.current) {
      const top = el.getBoundingClientRect().top
      next.set(id, top)
      const was = tops.current.get(id)
      if (still || was === undefined || Math.abs(was - top) < 0.5) continue
      el.animate([{ translate: `0 ${was - top}px` }, { translate: "0 0" }], {
        duration: ms("--t-move", 240),
        easing: cssVar("--ease-out") || "ease-out",
      })
    }
    tops.current = next
  })

  const settle = () => {
    if (hover.current || focus.current) queue.pause()
    else queue.resume()
  }
  const live = !isStatic
  return (
    <div
      ref={columnRef}
      {...landmarkProps}
      className="pk-toasts"
      data-static={isStatic ? "" : undefined}
      style={style}
      onFocus={
        live
          ? () => {
              focus.current = true
              settle()
            }
          : undefined
      }
      onBlur={
        live
          ? (e) => {
              if (e.currentTarget.contains(e.relatedTarget as Node | null)) return
              focus.current = false
              settle()
            }
          : undefined
      }
    >
      {rows.map(({ t, leaving }) => (
        <Toast
          key={t.id}
          ref={(el: HTMLDivElement | null) => {
            if (el) els.current.set(t.id, el)
            else els.current.delete(t.id)
          }}
          text={t.text}
          more={t.more}
          mark={t.mark}
          action={t.action ? { label: t.action.label, onAction: () => queue.act(t.key) } : undefined}
          data-key={t.key}
          data-exiting={leaving ? "" : undefined}
          data-replaced={t.replaces === undefined ? undefined : ""}
          aria-hidden={leaving ? true : undefined}
          onPointerEnter={
            live
              ? () => {
                  hover.current = true
                  settle()
                }
              : undefined
          }
          onPointerLeave={
            live
              ? () => {
                  hover.current = false
                  settle()
                }
              : undefined
          }
        />
      ))}
    </div>
  )
}

function reducedMotion(): boolean {
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches
}

function cssVar(name: string): string {
  return getComputedStyle(document.documentElement).getPropertyValue(name).trim()
}

/** A duration token in ms (`120ms`, `0.24s`). */
function ms(name: string, fallback: number): number {
  const v = cssVar(name)
  const n = parseFloat(v)
  if (!Number.isFinite(n)) return fallback
  return v.endsWith("ms") ? n : n * 1000
}
