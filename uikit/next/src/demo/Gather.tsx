import { useCallback, useEffect, useRef } from "react"
import "../shelf/site/engine.css"
import "../shelf/site/book3d.css"
import { SOFT } from "../book/demo/making"
import { creditOf, OWNER, photosById, sets } from "../shelf/demo/books"
import { Book3D, setCamera } from "../shelf/site/book3d"
import { displaySpineCm, type Book } from "../shelf/site/engine"
import { siteRoot } from "../shelf/site/root"
import { isStill } from "../start/demo/state"
import { getSession, type Session } from "./session"
import { useWalk } from "./walk"
import "./Gather.css"

/** At most this many papers fly (Studio editor/ui.js 296–345, hand-off rd-demo 4.6). */
export const MOST = 24
/** One paper's flight, ms; opaque until this share of it, then gone. */
const FLY = 560
const OPAQUE = 0.82
/** The gathering wants a window this wide at least. */
const WIDE = 760
/** The open book fades in over this long, starting this long before the last paper lands; the papers go and the
 *  sheet rises this long after it starts. */
const BOOK_IN = 220
const EARLY = 200
const HOLD = 360
/** The book's spring is given this long to come to rest in Finish's book. */
const SETTLE = 1400

/** The step between two papers' flights, ms, for `n` papers. */
export const stepOf = (n: number) => Math.min(34, 420 / n)
/** When the last of `n` papers lands, ms from the press. */
export const landedOf = (n: number) => (n - 1) * stepOf(n) + 420

const div = (cls: string) => {
  const e = document.createElement("div")
  e.className = cls
  return e
}

/** Whether a press on Finish gathers (spec rd-demo 4.6): the whole book in Arrange, a window 760 wide or more, no
 *  reduced motion, no `still=1`. */
export function gathers(s: Session): boolean {
  return (
    s.at.view === "book" &&
    innerWidth >= WIDE &&
    !matchMedia("(prefers-reduced-motion: reduce)").matches &&
    !isStill()
  )
}

/** The book the Book3D shows: the hero (the Oahu series of `BookSide`'s photograph, 28 × 21 like its box) with the
 *  session's title. */
function bookOf(title: string | undefined): Book {
  const hero = sets.hero()[0]
  if (title === undefined) return hero
  return { ...hero, title, cover: { ...hero.cover, title } }
}

/** `BookSide`'s cover width before the sheet is there: FinishSheet.css and BookSide.css for a holder `w` wide. */
function coverWidth(w: number): number {
  if (w - 32 >= 1040) return 300
  return Math.max(1, Math.min(300, w - 32 - 640 - 100))
}

/** A box of `el` as it stands once `sheet`'s own animations (its rise) have ended, in `host`'s coordinates. */
function restingBox(el: HTMLElement, sheet: Element | null, host: DOMRect) {
  const anims = sheet?.getAnimations() ?? []
  const was = anims.map((a) => a.currentTime)
  for (const a of anims) a.currentTime = Number(a.effect?.getComputedTiming().endTime ?? 0)
  const r = el.getBoundingClientRect()
  anims.forEach((a, i) => {
    a.currentTime = was[i]
  })
  return { x: r.left - host.left, y: r.top - host.top, w: r.width, h: r.height }
}

/** One gathering over Finish's holder `host` (spec rd-demo 4.6): the papers in view fly to the middle, an open
 *  Book3D fades in where they land, then the sheet opens (`open`) and the book closes into `BookSide`'s box, where
 *  its own cover takes over. Returns the way to end it: `skip` opens the sheet at rest (Esc, a press). With no paper
 *  in view the sheet opens at once and nothing is returned. */
export function gather(host: HTMLElement, open: () => void, title: string | undefined, done: () => void) {
  const view = host.getBoundingClientRect()
  // (each paper stands in its cell's `.pk-fp-half`)
  const papers = [...host.querySelectorAll<HTMLElement>(".pk-flatplan .pk-fp-cell .pk-fp-paper")]
    .filter((p) => {
      const r = p.getBoundingClientRect()
      return r.width > 0 && r.bottom > view.top && r.top < view.bottom
    })
    .slice(0, MOST)
  if (papers.length === 0) {
    open()
    return null
  }
  const n = papers.length
  const step = stepOf(n)
  const landed = landedOf(n)

  const layer = div("pk-demo-gather")
  layer.setAttribute("aria-hidden", "true")
  const ghosts = div("pk-demo-ghosts")
  const site = div("pk-demo-gather-site")
  layer.append(ghosts, site)
  host.append(layer)
  host.dataset.gathering = ""
  const root = siteRoot(site)
  const shadows = div("ps-b3d-shadows")
  const stage = div("ps-b3d-stage")
  site.append(shadows, stage)

  // the book open flat in the middle, at the size Finish's book will have
  const book = bookOf(title)
  const it = new Book3D({ book, photosById, author: OWNER.name, credit: creditOf(book), minSpineCm: displaySpineCm(book), pagesToShow: 12, shadowLayer: shadows })
  stage.append(it.el)
  it.setSize(coverWidth(view.width) / book.page.w)
  const mid = Math.max(1, Math.round(book.spreads.length / 2)) // views: 0 is the title page, then the spreads
  const sample = it.mountLeaves(mid)
  it.setPose("flat", { immediate: true, riffle: Math.max(0, sample.indexOf(mid)) / it.N })
  const hx = Math.round(view.width / 2)
  const by = Math.round(view.height / 2 + it.H / 2)
  setCamera(stage, { ox: hx, oy: Math.round(view.height / 2) })
  it.to({ x: hx, y: by, z: 0, sc: 1, lift: 0 }, { immediate: true })
  it.el.style.opacity = "0"
  shadows.style.opacity = "0"

  // the papers fly into the open book's spread
  const to = { x: hx - it.W, y: by - it.H, w: 2 * it.W }
  papers.forEach((paper, k) => {
    const r = paper.getBoundingClientRect()
    const x = r.left - view.left,
      y = r.top - view.top
    const g = paper.cloneNode(true) as HTMLElement
    g.classList.add("pk-demo-ghost")
    g.removeAttribute("tabindex")
    g.style.left = `${x}px`
    g.style.top = `${y}px`
    g.style.width = `${r.width}px`
    g.style.height = `${r.height}px`
    ghosts.append(g)
    paper.classList.add("pk-demo-gone")
    const at = `translate(${(to.x - x).toFixed(1)}px, ${(to.y - y).toFixed(1)}px) scale(${(to.w / r.width).toFixed(4)})`
    g.animate(
      [
        { transform: "none", opacity: 1 },
        { transform: at, opacity: 1, offset: OPAQUE },
        { transform: at, opacity: 0 },
      ],
      { duration: FLY, delay: k * step, easing: SOFT, fill: "both" },
    )
  })

  let dead = false
  let opened = false
  const timers: ReturnType<typeof setTimeout>[] = []
  const later = (ms: number, fn: () => void) => {
    timers.push(setTimeout(fn, ms))
  }
  const off: (() => void)[] = []
  const end = () => {
    if (dead) return
    dead = true
    for (const t of timers) clearTimeout(t)
    for (const f of off) f()
    for (const p of papers) p.classList.remove("pk-demo-gone")
    it.destroy()
    root.destroy()
    layer.remove()
    delete host.dataset.gathering
    done()
  }
  const openSheet = () => {
    if (opened) return
    opened = true
    open()
  }

  // the book fades in as the last papers land; then the papers go, the sheet rises and the book closes into it
  later(landed - EARLY, () => {
    it.el.style.transition = shadows.style.transition = `opacity ${BOOK_IN}ms`
    it.el.style.opacity = shadows.style.opacity = ""
  })
  later(landed - EARLY + HOLD, () => {
    ghosts.replaceChildren()
    openSheet()
    // the sheet is there after React's commit: the next frame
    const raf = requestAnimationFrame(into)
    off.push(() => cancelAnimationFrame(raf))
  })
  function into() {
    if (dead) return
    const cover = host.querySelector<HTMLElement>(".pk-finish-book-cover")
    const box = cover ? restingBox(cover, host.querySelector(".pk-finish"), host.getBoundingClientRect()) : null
    if (!box || box.w === 0) {
      // the sheet's narrowest form has no book: the book fades where it is
      it.el.style.opacity = shadows.style.opacity = "0"
      later(BOOK_IN, end)
      return
    }
    const cm = box.w / book.page.w
    if (Math.abs(cm - it.cm) > 0.001) it.setSize(cm)
    setCamera(stage, { ox: box.x + box.w / 2, oy: box.y + box.h / 2 })
    it.setPose("front")
    it.to({ x: box.x, y: box.y + box.h, z: 0, sc: 1, lift: 0 })
    void it.settled(SETTLE).then(end)
  }

  // Esc or a press: straight to the open sheet
  const skip = () => {
    if (dead) return
    openSheet()
    end()
    requestAnimationFrame(() => {
      for (const el of host.querySelectorAll(".pk-finish-scrim, .pk-finish")) for (const a of el.getAnimations()) a.finish()
    })
  }
  const onKey = (e: KeyboardEvent) => {
    if (e.key !== "Escape") return
    e.preventDefault()
    e.stopPropagation()
    skip()
  }
  const swallow = (e: Event) => {
    e.preventDefault()
    e.stopPropagation()
  }
  const onPress = (e: PointerEvent) => {
    swallow(e)
    // the click that follows the press would land on the sheet's scrim and close it
    addEventListener("click", swallow, { capture: true, once: true })
    setTimeout(() => {
      removeEventListener("click", swallow, { capture: true })
    }, 1000)
    skip()
  }
  addEventListener("keydown", onKey, { capture: true })
  addEventListener("pointerdown", onPress, { capture: true })
  off.push(() => {
    removeEventListener("keydown", onKey, { capture: true })
    removeEventListener("pointerdown", onPress, { capture: true })
  })
  return { skip, stop: end }
}

/** The bar's Finish in the demo's book (X12): gathers when `gathers` says so, else the sheet's rise alone. The run
 *  ends with the part. Outside the demo (no walk) nothing: Finish's demo opens its sheet as on its page. */
export function useGather(): ((open: () => void, host: HTMLDivElement) => void) | undefined {
  const walk = useWalk()
  const run = useRef<{ stop: () => void } | null>(null)
  useEffect(
    () => () => {
      run.current?.stop()
    },
    [],
  )
  const onFinish = useCallback((open: () => void, host: HTMLDivElement) => {
    if (run.current) return
    const s = getSession()
    if (!gathers(s)) {
      open()
      return
    }
    run.current = gather(host, open, s.open?.title, () => {
      run.current = null
    })
  }, [])
  return walk ? onFinish : undefined
}
