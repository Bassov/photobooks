import { createContext, useContext, useEffect, useLayoutEffect, useState } from "react"
import { winBox } from "../../kit/win"
import { type ToastContent, ToastQueue } from "../../ui/ToastRegion/ToastRegion"
import { ABOVE_TRAY, useTrayHeight } from "../Tray/TrayFrameDemo"
import type { FrameStart } from "./state"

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

/** Where the toasts stand (spec rd-frame 4.1), as px from the window's lower edge: the tray's height + 26 on the
 *  whole book, + 76 on a spread (12 px above the bar under the spread). The tray page's rule, so both pages put
 *  them in one place (rd-frame M188), plus the frame's own gap to the window's lower edge: the region is fixed to
 *  the window, and a scenario's narrow or short window (A10, A11, finish-sheet 03–05) centres the frame on the
 *  stage. */
export function useToastBottom(mode: FrameStart["mode"], view: FrameStart["view"]): number {
  return useTrayHeight(mode) + ABOVE_TRAY[view] + useFrameGap(mode)
}

/** Px from the frame's lower edge (the tray's) to the window's: 0 when the frame fills the window. */
function useFrameGap(mode: FrameStart["mode"]): number {
  const [gap, setGap] = useState(0)
  useLayoutEffect(() => {
    const el = document.querySelector<HTMLElement>(".pk-frame-tray")
    if (!el) return
    const place = () => {
      const win = winBox(el)
      setGap(Math.max(0, win.top + win.height - el.getBoundingClientRect().bottom))
    }
    place()
    const ro = new ResizeObserver(place)
    ro.observe(el)
    ro.observe(document.documentElement)
    window.addEventListener("resize", place)
    return () => {
      ro.disconnect()
      window.removeEventListener("resize", place)
    }
  }, [mode])
  return gap
}
