/** The product's window on `#/demo` (Designer spec rd-demo 4.3): a box of the page marked `data-pk-win`, the
 *  containing block of everything `position: fixed` inside it. Outside the demo there is none and the browser's
 *  viewport is the window. */
export const WIN = "[data-pk-win]"

/** A window's box in client px. */
export interface WinBox {
  left: number
  top: number
  width: number
  height: number
}

/** The closest window around `el` (or `el` itself), or null outside the demo. */
export function winOf(el: Element | null | undefined): HTMLElement | null {
  return el?.closest<HTMLElement>(WIN) ?? null
}

/** The box `el` measures by: its window's, or the viewport's when it has none. */
export function winBox(el: Element | null | undefined): WinBox {
  const win = winOf(el)
  if (!win) return { left: 0, top: 0, width: window.innerWidth, height: window.innerHeight }
  const r = win.getBoundingClientRect()
  return { left: r.left, top: r.top, width: r.width, height: r.height }
}
