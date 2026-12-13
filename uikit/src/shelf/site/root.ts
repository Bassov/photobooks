import "./site.css"

/** The site's box, in CSS pixels: what the demo read from `innerWidth` / `innerHeight` (spec rd-shelf 2). */
export interface SiteBox {
  w: number
  h: number
}

/** The site's root: the element it is drawn in, its box, kept by a ResizeObserver. */
export interface SiteRoot {
  el: HTMLElement
  readonly box: SiteBox
  /** Called with the new box whenever it changes; returns the way to stop listening. */
  onResize: (fn: (box: SiteBox) => void) => () => void
  destroy: () => void
}

/** Make `el` the site's root (`.pk-site`): the ported modules read its box, never the window's. */
export function siteRoot(el: HTMLElement): SiteRoot {
  el.classList.add("pk-site")
  const box: SiteBox = { w: el.clientWidth, h: el.clientHeight }
  const fns = new Set<(box: SiteBox) => void>()
  const ro = new ResizeObserver(() => {
    const w = el.clientWidth,
      h = el.clientHeight
    if (w === box.w && h === box.h) return
    box.w = w
    box.h = h
    for (const fn of fns) fn(box)
  })
  ro.observe(el)
  return {
    el,
    box,
    onResize(fn) {
      fns.add(fn)
      return () => fns.delete(fn)
    },
    destroy() {
      ro.disconnect()
      fns.clear()
    },
  }
}
