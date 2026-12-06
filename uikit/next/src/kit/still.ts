import { useLayoutEffect } from "react"

/* A page or scenario opens in its state: nothing transitions while it mounts (rd-settings-shop-edit-flake).
   A scenario may reach its state a commit or two after mount (PS03 types its wrong values in an effect), so
   `<html data-still>` stays until the DOM has been quiet for QUIET frames (at most CAP ms); page.css turns every
   transition off under it. A state change after that animates as before. */
const QUIET = 2
const CAP = 1000

export function useStillWhileMounting(key: string) {
  useLayoutEffect(() => {
    const root = document.documentElement
    root.setAttribute("data-still", "")
    let changed = false
    let quiet = 0
    let frame = 0
    const start = performance.now()
    const seen = new MutationObserver(() => {
      changed = true
    })
    seen.observe(document.body, { subtree: true, childList: true, attributes: true, characterData: true })
    const stop = () => {
      seen.disconnect()
      cancelAnimationFrame(frame)
      root.removeAttribute("data-still")
    }
    const tick = (now: number) => {
      quiet = changed ? 0 : quiet + 1
      changed = false
      if (quiet >= QUIET || now - start >= CAP) {
        stop()
        return
      }
      frame = requestAnimationFrame(tick)
    }
    frame = requestAnimationFrame(tick)
    return stop
  }, [key])
}
