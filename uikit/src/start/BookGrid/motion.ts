import { type RefObject, useLayoutEffect, useRef } from "react"

/** Where each tile stood (by its book) before a Duplicate or a Remove, the order it stood in, and the
 *  easing the others move with (spec rd-start 4.2). */
interface Moved {
  at: Map<string, DOMRect>
  keys: string
  easing: "--ease-spring" | "--ease-out"
}

const tilesOf = (root: HTMLElement | null) =>
  [...(root?.querySelectorAll<HTMLElement>(".pk-bookgrid > .pk-booktile") ?? [])]

function places(root: HTMLElement | null, keys: readonly string[]): Map<string, DOMRect> {
  return new Map(tilesOf(root).map((el, i) => [keys[i] ?? "", el.getBoundingClientRect()]))
}

/** A time token in ms: `120ms` and `.12s` alike (the product's sheets write seconds); none or 0: `fallback`. */
function ms(root: Element, name: string, fallback: number): number {
  const value = getComputedStyle(root).getPropertyValue(name).trim()
  const n = parseFloat(value)
  const time = value.endsWith("ms") ? n : value.endsWith("s") ? n * 1000 : n
  return time || fallback
}

const reduced = () => matchMedia("(prefers-reduced-motion: reduce)").matches

/** The removed tile fades out in `--t-state` where it stood (spec 4.2 "Remove"): a copy of it, out of the
 *  list and of the accessibility tree, while the others close up under it. `root` is positioned. */
function fadeOut(root: HTMLElement | null, tile: HTMLElement | undefined) {
  if (!root || !tile) return
  const r = tile.getBoundingClientRect()
  const o = root.getBoundingClientRect()
  const ghost = tile.cloneNode(true) as HTMLElement
  ghost.removeAttribute("role")
  ghost.setAttribute("aria-hidden", "true")
  ghost.inert = true
  for (const el of ghost.querySelectorAll("[id]")) el.removeAttribute("id")
  ghost.classList.add("is-leaving")
  Object.assign(ghost.style, {
    position: "absolute",
    margin: "0",
    pointerEvents: "none",
    left: `${String(r.left - o.left)}px`,
    top: `${String(r.top - o.top)}px`,
    width: `${String(r.width)}px`,
  })
  root.append(ghost)
  const fade = ghost.animate([{ opacity: 1 }, { opacity: 0 }], {
    duration: ms(root, "--t-state", 120),
    fill: "forwards",
  })
  const drop = () => ghost.remove()
  fade.finished.then(drop, drop)
}

export interface BookGridMotion {
  /** Call before the copy joins the books: once the order has changed, the others spring over `--t-move`. */
  duplicating: () => void
  /** Call before the tile at `index` leaves the books: it fades out where it stood (`--t-state`) and,
   *  once the order has changed, the others close up over `--t-move` `--ease-out`. */
  removing: (index: number) => void
  /** A Duplicate that did not happen: nothing moves. */
  cancel: () => void
}

/** The books' motion after a Duplicate or a Remove (spec rd-start 4.2): the tiles of `root`'s `BookGrid`,
 *  one per key of `keys` in order, move from their old places to the new ones; reduced motion: at once. */
export function useBookGridMotion(root: RefObject<HTMLElement | null>, keys: readonly string[]): BookGridMotion {
  const before = useRef<Moved | null>(null)
  const order = keys.join("\n")
  useLayoutEffect(() => {
    const was = before.current
    if (!was || was.keys === order) return
    before.current = null
    const el = root.current
    if (!el || reduced()) return
    const duration = ms(el, "--t-move", 240)
    const easing = getComputedStyle(el).getPropertyValue(was.easing).trim() || "ease-out"
    const now = places(el, keys)
    const tiles = tilesOf(el)
    keys.forEach((key, i) => {
      const from = was.at.get(key)
      const to = now.get(key)
      const tile = tiles[i]
      if (!from || !to || !tile) return
      const dx = from.left - to.left
      const dy = from.top - to.top
      if (dx === 0 && dy === 0) return
      tile.animate([{ translate: `${String(dx)}px ${String(dy)}px` }, { translate: "0 0" }], { duration, easing })
    })
  })
  return {
    duplicating: () => {
      before.current = { at: places(root.current, keys), keys: order, easing: "--ease-spring" }
    },
    removing: (index) => {
      if (reduced()) return
      before.current = { at: places(root.current, keys), keys: order, easing: "--ease-out" }
      fadeOut(root.current, tilesOf(root.current)[index])
    },
    cancel: () => {
      before.current = null
    },
  }
}
