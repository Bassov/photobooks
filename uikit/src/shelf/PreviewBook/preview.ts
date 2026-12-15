// Preview's book (spec rd-shelf 4.7; port of the Studio's editor/preview.js `build`, `place`, `setAjar`, `openBook`,
// `closeBook`, `onKey`, every number unchanged): the book being edited, closed and turned 24° in the hand; the pointer
// resting on it opens it ajar and moving across it thumbs through it; a click (or Enter, or →) opens it at the cover
// in the site's reader with `form: "preview"`. It is drawn in its own site root (`.pk-site`), the box rule of spec
// rd-shelf 2: the box is the root's, never the window's. The flight of the 3D book into the reader's spread belongs
// to the shelf's object and is not drawn here (as on the site, `reading.ts`): the reader's room fades in over it.
import "../site/engine.css"
import "../site/book3d.css"
import "./preview.css"
import { Book3D, setCamera } from "../site/book3d"
import { displaySpineCm, type Book, type FaceOf, type PhotosById } from "../site/engine"
import { createReader } from "../site/reader"
import type { ReaderStart } from "../site/reading"
import { siteRoot } from "../site/root"

const rad = (d: number) => (d * Math.PI) / 180
const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v))
/** How far the closed book is turned away, in degrees (the Studio's FACE; book3d `POSES.facing.ry`). */
export const FACE = 24
/** Open in the hand: the block towards you, the cover leaning out. */
const HAND = { ry: 10, cover: 126, fan: -0.3 }
/** The Preview's strip over the book (Preview.css `.pk-preview-top`). */
const TOP = 60

export type PreviewState = "hand" | "opening" | "reading" | "closing"

/** Where a scenario starts the Preview: `hand`, the book ajar as under a resting pointer; or the reader open at a
 *  view, with the reader's own scenario states (`site/reading.ts`). */
export type PreviewStart = "hand" | ReaderStart

/** Everything the Preview shows, by value: this module reads no sample and no demo (the kit's come from
 *  `PreviewMount.tsx`, the demo's wrapper). */
export interface PreviewOptions {
  book: Book
  photosById: PhotosById
  author: string
  credit: string
  creditOf: (book: Book) => string
  start?: PreviewStart
  /** The book's pages as their owner draws them (`RenderOptions.face`), in the hand and in the reader: given, no
   *  page has the kit's slots or folios. */
  face?: FaceOf
  /** What goes full screen (`ReadingOptions.root`); default the Preview's site root. */
  root?: HTMLElement
}

export interface PreviewBookApi {
  readonly state: PreviewState
  /** `Open the book`: opens at the cover (spec rd-shelf 4.7). */
  open: () => void
  /** A key heard before the reader's root hears it (the Preview's layer listens on the window): what the Preview
   *  does with it. `true`: the key was the Preview's, and nothing else may hear it. */
  key: (e: KeyboardEvent) => boolean
  destroy: () => void
}

const div = (cls: string) => {
  const e = document.createElement("div")
  e.className = cls
  return e
}

/** Build Preview's book into the site's root `host`. */
export function mountPreview(host: HTMLElement, opts: PreviewOptions): PreviewBookApi {
  const REDUCED = matchMedia("(prefers-reduced-motion: reduce)").matches
  const TOUCH = matchMedia("(hover: none)").matches
  const { book } = opts
  // the root's place first: it covers the host's layer, so its box is read at its size. Set here, not in a sheet,
  // since every rule of the site stands under `.pk-site` (spec rd-shelf 2)
  host.classList.add("ps-pv")
  host.style.position = "absolute"
  host.style.inset = "0"
  const box = siteRoot(host)
  /** Under the Preview's strip (z 5) in the hand; over it while the reader is open (the Studio's `.pvw-top` gone). */
  const lift = (reading: boolean) => {
    host.style.zIndex = reading ? "6" : "4"
    host.classList.toggle("is-reading", reading)
    hit.classList.toggle("is-off", reading)
    hint.classList.toggle("is-off", reading)
  }

  const shadows = div("ps-b3d-shadows ps-pv-shadows")
  shadows.setAttribute("aria-hidden", "true")
  const stage = div("ps-b3d-stage ps-pv-stage")
  stage.setAttribute("aria-hidden", "true")
  const hit = document.createElement("button")
  hit.type = "button"
  hit.className = "ps-pv-hit"
  hit.setAttribute("aria-label", "The book. Enter opens it.")
  const hint = document.createElement("p")
  hint.className = "ps-pv-hint"
  hint.textContent = TOUCH ? "Tap the book to open it." : "Move across the book to thumb through it. Click to open it."
  host.append(shadows, stage, hit, hint)
  lift(false)

  const reader = createReader(host, {
    photosById: opts.photosById,
    author: opts.author,
    creditOf: opts.creditOf,
    onClose: () => void closeBook(),
    nextOf: () => undefined,
    form: "preview",
    ...(opts.face ? { face: opts.face } : null),
    ...(opts.root ? { fullRoot: opts.root } : null),
    ...(typeof opts.start === "object" && opts.start.fullscreen === false ? { fullscreen: false } : null),
  })

  const it = new Book3D({
    book,
    photosById: opts.photosById,
    cm: 16,
    pagesToShow: 12,
    author: opts.author,
    credit: opts.credit,
    minSpineCm: displaySpineCm(book),
    shadowLayer: shadows,
    ...(opts.face ? { face: opts.face } : null),
  })
  stage.append(it.el)
  let state: PreviewState = "hand",
    ajar = false,
    x = 0,
    y = 0,
    xc = 0,
    xa = 0,
    dead = false
  let ajarTimer: ReturnType<typeof setTimeout> | undefined,
    shutTimer: ReturnType<typeof setTimeout> | undefined,
    idleTimer: ReturnType<typeof setTimeout> | undefined
  const setState = (s: PreviewState) => {
    state = s
    host.dataset.state = s
  }
  setState("hand")

  /* where the book stands in the hand */
  function metrics() {
    const { w: W, h: H } = box.box
    const { w, h: ph } = book.page
    const narrow = W < 700
    // the book takes most of the box: it is the only thing in it
    const cm = Math.min(((H - TOP) * (narrow ? 0.48 : 0.7)) / ph, (W * (narrow ? 0.8 : 0.66)) / (w * (narrow ? 1 : 1.5)), 40)
    const gy = Math.round(TOP + (H - TOP) * 0.455 + (ph * cm) / 2)
    return { W, H, cm, gy }
  }
  function place(immediate: boolean) {
    const m = metrics()
    it.setSize(m.cm)
    setCamera(stage, { P: 2000, ox: m.W / 2, oy: m.gy - it.H * 0.55 })
    // shut, the book stands in the middle; open in the hand it moves over so that cover and pages are in the middle
    const face = it.W * Math.cos(rad(FACE)) + it.T * Math.sin(rad(FACE))
    xc = Math.round((m.W - face) / 2 + (it.T / 2) * Math.sin(rad(FACE)))
    xa = Math.round(m.W / 2 - it.W * 0.14)
    x = ajar ? xa : xc
    y = m.gy
    if (state === "hand") it.to({ x, y, z: 0, sc: 1 }, { immediate })
    const s = hit.style
    s.left = m.W / 2 - it.W * 0.9 + "px"
    s.width = it.W * 1.8 + "px"
    s.top = y - it.H * 1.1 + "px"
    s.height = it.H * 1.2 + "px"
    hint.style.top = Math.min(m.H - 34, y + it.H * 0.13 + 30) + "px"
  }

  // the pointer: resting on the book opens it in the hand; moving across it thumbs through
  function thumb(cx: number) {
    if (!ajar || state !== "hand") return
    // from the gutter to the fore edge of the right-hand pages
    it.riffle(clamp((cx - xa - it.W * 0.08) / (it.W * 0.84), 0, 1), { loose: true })
    clearTimeout(idleTimer)
    idleTimer = setTimeout(() => ajar && state === "hand" && it.riffle(Math.round(it.rp * it.N) / it.N), 240)
  }
  const local = (e: PointerEvent) => e.clientX - host.getBoundingClientRect().left
  function setAjar(on: boolean) {
    if (state !== "hand" || ajar === on) return
    ajar = on
    host.classList.toggle("is-ajar", on)
    clearTimeout(idleTimer)
    if (on) it.mountLeaves(null)
    it.setPose(on ? "ajar" : "facing")
    x = on ? xa : xc
    it.to(on ? { ...HAND, x } : { ry: FACE, x })
  }
  const off: (() => void)[] = []
  const listen = <K extends keyof HTMLElementEventMap>(el: HTMLElement, ev: K, fn: (e: HTMLElementEventMap[K]) => void) => {
    el.addEventListener(ev, fn)
    off.push(() => el.removeEventListener(ev, fn))
  }
  listen(hit, "pointerenter", (e) => {
    if (e.pointerType !== "mouse" || state !== "hand") return
    clearTimeout(shutTimer)
    clearTimeout(ajarTimer)
    const cx = local(e)
    ajarTimer = setTimeout(() => {
      setAjar(true)
      thumb(cx)
    }, 120)
  })
  listen(hit, "pointermove", (e) => {
    if (e.pointerType === "mouse") thumb(local(e))
  })
  listen(hit, "pointerleave", () => {
    clearTimeout(ajarTimer)
    clearTimeout(shutTimer)
    shutTimer = setTimeout(() => setAjar(false), 180)
  })
  listen(hit, "click", () => void openBook(0))

  async function openBook(view: number, then?: () => void) {
    if (state !== "hand" || dead) return
    setState("opening")
    clearTimeout(ajarTimer)
    clearTimeout(shutTimer)
    clearTimeout(idleTimer)
    reader.open(book, view)
    lift(true)
    await reader.ready()
    // (the Preview may have been torn down meanwhile)
    if (dead || (state as PreviewState) !== "opening") return
    setState("reading")
    reader.reveal()
    then?.()
  }
  async function closeBook() {
    if (state !== "reading") return
    setState("closing")
    reader.close()
    lift(false)
    host.classList.remove("is-ajar")
    ajar = false
    it.setPose("facing")
    x = xc
    it.to({ x, y, z: 0, sc: 1, ry: FACE })
    await it.settled(REDUCED ? 0 : 1000)
    if (dead) return
    setState("hand")
    hit.focus({ preventScroll: true })
  }

  // it turns out of the row and into the hand
  it.setPose("facing", { immediate: true })
  place(true)
  const start = opts.start
  if (!REDUCED && start === undefined) {
    it.to({ ry: 74, lift: 46 }, { immediate: true })
    requestAnimationFrame(() => !dead && it.to({ ry: FACE, lift: 0 }))
  }
  it.sharpen(1600)
  off.push(box.onResize(() => place(true)))

  // a scenario's still
  if (start === "hand") {
    setAjar(true)
    // the pointer rests on the middle of the book
    thumb(xa + it.W * 0.5)
  } else if (start) {
    void openBook(start.view === "end" ? book.spreads.length + 1 : start.view, () => {
      if (start.grid) reader.showGrid(true)
      if (start.full) reader.showFull(start.full)
      if (start.play != null) reader.play(start.play)
      if (start.zoom) reader.zoom(start.zoom.z, start.zoom.at)
    })
  }

  function key(e: KeyboardEvent) {
    if (e.metaKey || e.ctrlKey || e.altKey) return false
    // the reader has its own keys; Esc there leaves its layers one a press (All pages, full screen, zoom, the book),
    // not the Preview
    if (state === "reading") {
      if (e.key !== "Escape") return false
      e.preventDefault()
      reader.escape()
      return true
    }
    if (state !== "hand") {
      // between the hand and the reader nothing is asked of it
      if (e.key === "Escape" || e.key.startsWith("Arrow") || e.key === " ") {
        e.preventDefault()
        return true
      }
      return false
    }
    // in the hand Esc is the Preview's own (it closes)
    if (e.key === "ArrowRight" || ((e.key === "Enter" || e.key === " ") && e.target === hit)) {
      e.preventDefault()
      void openBook(0)
      return true
    }
    return false
  }

  return {
    get state() {
      return state
    },
    open: () => void openBook(0),
    key,
    destroy() {
      dead = true
      clearTimeout(ajarTimer)
      clearTimeout(shutTimer)
      clearTimeout(idleTimer)
      for (const f of off) f()
      reader.destroy()
      it.destroy()
      box.destroy()
      shadows.remove()
      stage.remove()
      hit.remove()
      hint.remove()
      host.classList.remove("ps-pv", "is-reading", "is-ajar")
      host.style.removeProperty("position")
      host.style.removeProperty("inset")
      host.style.removeProperty("z-index")
      delete host.dataset.state
    },
  }
}
