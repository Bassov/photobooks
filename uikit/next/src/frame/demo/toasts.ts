import { createContext, type RefObject, useContext, useEffect, useLayoutEffect, useState } from "react"
import { type ToastContent, ToastQueue } from "../../ui/ToastRegion/ToastRegion"

/** The demo frame's toasts: later items (the saving word's trouble, the tray's closing toasts) add theirs here. */
export const FrameToasts = createContext<ToastQueue | null>(null)

export function useFrameToasts(): ToastQueue | null {
  return useContext(FrameToasts)
}

/** The kit's door to the demo's toasts for checks and walk-throughs: `window.dispatchEvent(new
 *  CustomEvent(TOAST_EVENT, { detail: { text: "…" } }))` adds a toast to the frame on the page. */
export const TOAST_EVENT = "pk-frame-toast"

export function useToastDoor(queue: ToastQueue) {
  useEffect(() => {
    const add = (e: Event) => {
      if (e instanceof CustomEvent) queue.add(e.detail as ToastContent)
    }
    window.addEventListener(TOAST_EVENT, add)
    return () => window.removeEventListener(TOAST_EVENT, add)
  }, [queue])
}

/** Where the toasts stand (spec rd-frame 4.1): 12 px above the bar under the spread on a spread (the table's
 *  lower edge + 76), above the tray on the whole book (+ 26), as px from the window's lower edge. */
export function useToastBottom(table: RefObject<HTMLElement | null>, spread: boolean): number {
  const [bottom, setBottom] = useState(26)
  useLayoutEffect(() => {
    const el = table.current
    if (!el) return
    const place = () => setBottom(window.innerHeight - el.getBoundingClientRect().bottom + (spread ? 76 : 26))
    place()
    const ro = new ResizeObserver(place)
    ro.observe(el)
    window.addEventListener("resize", place)
    return () => {
      ro.disconnect()
      window.removeEventListener("resize", place)
    }
  }, [table, spread])
  return bottom
}
