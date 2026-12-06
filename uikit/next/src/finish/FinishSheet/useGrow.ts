import { useLayoutEffect, type RefObject } from "react"
import { formOf, heightOf } from "./grow"

/** The right side's padding at the right (36), less the scroll bar's width while it scrolls, so the cards keep
 *  their 568 px. */
const PAD_RIGHT = 36

const reduced = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches

/** The sheet's growth (Designer spec rd-finish 4.1): one `ResizeObserver` on the frame's box (the scrim) and the
 *  right side's content. It writes on the DOM, with no render: the sheet's height in px (moving in `--t-move`, at
 *  once under reduced motion), `data-form`, `data-moving` while the height moves (the right side is
 *  `overflow: hidden` then), and the right side's `tabindex="0"` only while it scrolls. Its first call comes before
 *  the first paint; until then the static CSS stands. */
export function useGrow(
  scrim: RefObject<HTMLElement | null>,
  sheet: RefObject<HTMLElement | null>,
  body: RefObject<HTMLElement | null>,
  flow: RefObject<HTMLElement | null>,
) {
  useLayoutEffect(() => {
    const box = scrim.current
    const el = sheet.current
    const side = body.current
    const inner = flow.current
    if (!box || !el || !side || !inner) return
    let flowH = 0
    let height: number | null = null
    let scrolls = false
    // Once the height stands: the right side takes Tab only while it scrolls; its bar comes out of the padding.
    // While the height moves the right side keeps its last tab stop (a focused right side keeps the focus).
    const settle = () => {
      side.style.paddingRight = ""
      const bar = side.offsetWidth - side.clientWidth
      if (bar > 0) side.style.paddingRight = `${PAD_RIGHT - bar}px`
      if ("moving" in el.dataset) return
      if (scrolls) side.tabIndex = 0
      else side.removeAttribute("tabindex")
    }
    const apply = () => {
      const w = box.clientWidth
      const h = box.clientHeight
      const cs = getComputedStyle(side)
      const content = flowH + parseFloat(cs.paddingTop) + parseFloat(cs.paddingBottom)
      const next = heightOf(h, content)
      el.dataset.form = formOf(w, h)
      scrolls = content - next > 0.5
      if (height !== null && Math.abs(next - height) > 0.01 && !reduced()) el.dataset.moving = ""
      height = next
      el.style.height = `${next}px`
      settle()
    }
    const ro = new ResizeObserver((entries) => {
      for (const e of entries) {
        if (e.target === inner) flowH = e.borderBoxSize[0]?.blockSize ?? inner.offsetHeight
      }
      apply()
    })
    // The move ends when no height transition runs any more (an interrupted one is followed by the next).
    const onEnd = (e: TransitionEvent) => {
      if (e.target !== el || e.propertyName !== "height") return
      const running = el
        .getAnimations()
        .some((a) => a instanceof CSSTransition && a.transitionProperty === "height" && a.playState === "running")
      if (running) return
      delete el.dataset.moving
      settle()
    }
    ro.observe(box)
    ro.observe(inner)
    el.addEventListener("transitionend", onEnd)
    el.addEventListener("transitioncancel", onEnd)
    return () => {
      ro.disconnect()
      el.removeEventListener("transitionend", onEnd)
      el.removeEventListener("transitioncancel", onEnd)
    }
  }, [scrim, sheet, body, flow])
}
