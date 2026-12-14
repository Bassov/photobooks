import { createContext } from "react"

/** The front endpaper (after the cover) or the back one (before the back cover). */
export type EndpaperSide = "front" | "back"

/** Whether the book has endpapers (Book settings' `Endpapers`, rd-cover C13) and the photo each keeps while they are
 *  off. Off, the two endpaper cells are away from the whole book (their places in the grid stay in the DOM, hidden,
 *  so the spreads keep theirs among the grid's children); on again they come back with their photos. Without a
 *  provider the book has them. The photos are the stage's own (the whole book draws them through its slot). */
export interface EndpapersShown {
  shown: boolean
  photos?: Readonly<Record<EndpaperSide, unknown>>
}

export const EndpapersContext = createContext<EndpapersShown>({ shown: true })

/** The cells leave and come back, and the others close up, in `--t-move` (rd-cover spec 4.6). */
const MOVE_MS = 240
const EASE_OUT = "cubic-bezier(0.2, 0.8, 0.2, 1)"

/** The whole book's cells as the switch is pressed: each cell's place, and a still copy of the endpaper cells
 *  that are about to leave. */
export interface CellsBefore {
  grid: HTMLElement
  places: Map<Element, DOMRect>
  leaving: { copy: HTMLElement; place: DOMRect }[]
}

const cellsOf = (grid: HTMLElement) => [...grid.children].filter((c) => c.classList.contains("pk-fp-cell"))
const isEnd = (c: Element) => c.getAttribute("data-kind") === "endpaper"

/** Before the switch changes the book: where the cells stand (null when there is no whole book, or motion is
 *  reduced: then they leave and come back at once). */
export function cellsBefore(leaving: boolean): CellsBefore | null {
  const grid = document.querySelector<HTMLElement>(".pk-fp-grid")
  if (!grid || matchMedia("(prefers-reduced-motion: reduce)").matches) return null
  const places = new Map<Element, DOMRect>()
  const gone: CellsBefore["leaving"] = []
  for (const c of cellsOf(grid)) {
    const place = c.getBoundingClientRect()
    places.set(c, place)
    if (leaving && isEnd(c) && c instanceof HTMLElement) {
      const copy = c.cloneNode(true) as HTMLElement
      copy.removeAttribute("tabindex")
      copy.removeAttribute("role")
      copy.removeAttribute("aria-label")
      copy.setAttribute("aria-hidden", "true")
      copy.setAttribute("data-leaving", "")
      gone.push({ copy, place })
    }
  }
  return { grid, places, leaving: gone }
}

/** After it: the leaving cells fade where they stood while the others close up (FLIP); cells coming back fade in
 *  at their places while the others open up for them. */
export function cellsAfter(before: CellsBefore) {
  const { grid, places, leaving } = before
  const timing = { duration: MOVE_MS, easing: EASE_OUT }
  for (const c of cellsOf(grid)) {
    if (!(c instanceof HTMLElement) || c.hidden) continue
    const from = places.get(c)
    const to = c.getBoundingClientRect()
    if (isEnd(c) && from && from.width === 0) {
      c.animate([{ opacity: 0 }, { opacity: 1 }], timing)
      continue
    }
    if (!from) continue
    const dx = from.x - to.x
    const dy = from.y - to.y
    if (Math.abs(dx) < 0.5 && Math.abs(dy) < 0.5) continue
    c.animate([{ transform: `translate(${String(dx)}px, ${String(dy)}px)` }, { transform: "none" }], timing)
  }
  for (const { copy, place } of leaving) {
    // out of the grid's flow, over the place it left
    Object.assign(copy.style, { position: "absolute", margin: "0", pointerEvents: "none", width: `${String(place.width)}px` })
    grid.append(copy)
    const host = (copy.offsetParent as HTMLElement | null) ?? document.body
    const h = host.getBoundingClientRect()
    copy.style.left = `${String(place.left - h.left - host.clientLeft + host.scrollLeft)}px`
    copy.style.top = `${String(place.top - h.top - host.clientTop + host.scrollTop)}px`
    copy.animate([{ opacity: 1 }, { opacity: 0 }], { ...timing, fill: "forwards" }).onfinish = () => {
      copy.remove()
    }
  }
}
