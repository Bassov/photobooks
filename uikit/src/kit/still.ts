import { useLayoutEffect } from "react"

/* A page or scenario opens in its state: nothing transitions while it mounts (rd-settings-shop-edit-flake).
   A scenario may reach its state a commit or two after mount (PS03 types its wrong values in an effect), so
   `<html data-still>` stays until the DOM has been quiet for QUIET frames (at most CAP frames); page.css zeroes
   `--t-state` under it (the controls' state transitions only; screens keep their own motion). A state change after that animates as before.
   Frames are counted by the browser's own rendering loop, not requestAnimationFrame / performance.now: a test's
   `page.clock` fakes those, and under a paused clock `data-still` would outlive mount for the whole test. */
const QUIET = 2
const CAP = 60

/** Calls `cb` in the next rendering frame: a fresh ResizeObserver reports its first size there (clock-free). */
function nextFrame(cb: () => void) {
  const ro = new ResizeObserver(() => {
    ro.disconnect()
    cb()
  })
  ro.observe(document.documentElement)
  return () => ro.disconnect()
}

export function useStillWhileMounting(key: string) {
  useLayoutEffect(() => {
    const root = document.documentElement
    root.setAttribute("data-still", "")
    let changed = false
    let quiet = 0
    let frames = 0
    let cancel = () => {}
    const seen = new MutationObserver(() => {
      changed = true
    })
    seen.observe(document.body, { subtree: true, childList: true, attributes: true, characterData: true })
    const stop = () => {
      seen.disconnect()
      cancel()
      root.removeAttribute("data-still")
    }
    const tick = () => {
      quiet = changed ? 0 : quiet + 1
      changed = false
      frames += 1
      if (quiet >= QUIET || frames >= CAP) {
        stop()
        return
      }
      cancel = nextFrame(tick)
    }
    cancel = nextFrame(tick)
    return stop
  }, [key])
}
