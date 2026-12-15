/* A picture of the site on its way (Designer Spec rd-demo-book-1 5, 2.2): plain DOM on `core/arrival.ts`, so the
   built site may use it. The place holds its colour until the picture arrives, the picture fades in over it (240 ms,
   none under reduced motion or for a picture already there), a narrower file already there lies under a wider one
   that is still on its way, and a picture that did not arrive leaves the colour in its place. Nothing is said. */
import { failHeld, fades, forgetHeld, note, stateOf } from "../../core/arrival"

const SIZED = /^(.*)-(\d+)\.webp$/
/** The widths the site's files come in, widest first (`PhotoSize`). */
const WIDTHS = [3840, 1600, 640, 160]
/** `arrival.under` for the site's own widths, without its walk over every address noted on the visit (a shelf of a
 *  hundred books draws thousands of pictures): the widest narrower file of the same picture that is there. */
function underOf(src: string): string | undefined {
  const [, stem, w] = SIZED.exec(src) ?? []
  if (stem === undefined) return undefined
  for (const n of WIDTHS) {
    const at = `${stem}-${String(n)}.webp`
    if (n < Number(w) && stateOf(at) === "there") return at
  }
  return undefined
}

export interface Arrive {
  /** The element that clips the picture and holds its colour; the picture is appended to it. */
  ground: HTMLElement
  /** The place's colour (`tone ?? dominant`); none: a picture that does not arrive calls `lost`. */
  colour?: string | undefined
  /** The picture's address. */
  src: string
  /** A demo's hold: the picture is never asked and waits for as long as the page is open. */
  late?: boolean | undefined
  /** A demo's forced failure (`Site`'s `lost`): the failure is noted on behalf of this set (`arrival.failHeld`), so
   *  it is forgotten when the demo leaves (`leave`); a real failure stays by address (Spec 4). */
  forced?: Set<string> | undefined
  /** A picture with no colour that did not arrive (rd-shelf 4.6: the place takes its empty look). */
  lost?: (img: HTMLImageElement) => void
}

const asked = new WeakMap<HTMLImageElement, Arrive>()
/** The demos' forced sets whose demo has left: a picture of theirs failing late notes nothing (M274). */
const left = new WeakSet<Set<string>>()

/** The demo that forced `forced` leaves: its failures are forgotten, and one that arrives after (a picture asked
 *  before the leave whose `error` comes later) is not noted again, so it does not outlive the demo (M268, M274). */
export function leave(forced: Set<string>): void {
  left.add(forced)
  forgetHeld(forced)
}

/** Draws `img` in its place (appended to `ground` unless it already has a parent) and follows it to its end. */
export function arrive(img: HTMLImageElement, a: Arrive): HTMLImageElement {
  asked.set(img, a)
  a.ground.style.backgroundColor = a.colour ?? ""
  img.classList.add("ps-pic")
  if (!img.parentNode) a.ground.append(img)
  img.dataset.pic = "wait"
  if (a.late) return img
  const there = stateOf(a.src) === "there"
  if (there || !fades()) img.dataset.still = ""
  if (there) img.dataset.pic = "there"
  const low = there ? undefined : underOf(a.src)
  let below: HTMLImageElement | null = null
  const drop = () => {
    below?.remove()
    below = null
    delete img.dataset.over
  }
  if (low) {
    below = img.cloneNode() as HTMLImageElement
    below.classList.add("ps-pic-under")
    below.dataset.pic = "there"
    below.dataset.still = ""
    below.alt = ""
    below.setAttribute("aria-hidden", "true")
    below.loading = "eager"
    below.src = low
    img.dataset.over = ""
    img.before(below)
  }
  img.addEventListener("load", () => {
    note(a.src, "there")
    // a picture complete before it is seen shows without the fade (Spec 2.2)
    if (img.dataset.pic !== "there" && !img.isConnected) img.dataset.still = ""
    img.dataset.pic = "there"
    if (img.dataset.still !== undefined) return drop()
    img.addEventListener("transitionend", drop, { once: true })
    setTimeout(drop, 400) // a place out of layout never ends its transition
  })
  img.addEventListener("error", () => {
    // a file swapped in by the reader's zoom that fails leaves the one that was there
    if (img.dataset.pic === "there") return
    if (!a.forced) note(a.src, "failed")
    else if (!left.has(a.forced) && stateOf(a.src) !== "failed") {
      // asked again after a `retry()`, which forgot the failure: the demo fails it afresh
      forgetHeld(new Set([a.src]))
      failHeld(a.src, a.forced)
    }
    img.dataset.pic = "failed"
    if (a.colour !== undefined) return
    drop()
    a.lost?.(img)
  })
  img.src = a.src
  if (img.complete && img.naturalWidth > 0) {
    img.dataset.still = ""
    img.dataset.pic = "there"
  }
  return img
}

/** Asks again for every picture under `root` that did not arrive: a new `img` in its place (Spec 5, the reader on
 *  landing on a view). */
export function askAgain(root: ParentNode): void {
  for (const img of root.querySelectorAll<HTMLImageElement>('img.ps-pic[data-pic="failed"]')) {
    const a = asked.get(img)
    if (!a) continue
    const fresh = img.cloneNode() as HTMLImageElement
    fresh.removeAttribute("src")
    delete fresh.dataset.still
    delete fresh.dataset.over
    img.replaceWith(fresh)
    arrive(fresh, a)
  }
}
