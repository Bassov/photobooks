// The book as a 3D object: one solid thing with a hinge, a page block and leaves. Port of the Studio's
// core/book3d.js (spec rd-shelf 1), line by line: every pose, spring and number unchanged except the three row rules of kit-shelf-perf and the shades written
// in steps of 1/256 (kit-shelf-unseen-faces). Classes carry the
// site's prefix `ps-` (spec rd-shelf 2). CSS 3D transforms only. Faces come from engine.ts; motion is
// spring-driven and interruptible. Styles: book3d.css.
import { logoInline } from "./brand"
import { dropFaces, holdFace, refaceAt, renderCover, renderPage, spineWidthCm, type Book, type FaceOf, type PhotosById, type PhotoSize } from "./engine"

/* ───────────────────────── springs ───────────────────────── */

const REDUCED = typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches
// Chromium (and only it) rasterises a layer seen in perspective without the screen's pixel ratio: see Book3D._raster
const COARSE = typeof matchMedia === "function" && matchMedia("(pointer: coarse)").matches
const CHROMIUM =
  typeof navigator !== "undefined" &&
  (!!(navigator as Navigator & { userAgentData?: unknown }).userAgentData || /Chrom(e|ium)\//.test(navigator.userAgent || ""))

class Spring {
  x: number
  t: number
  v: number
  k: number
  c: number
  constructor(v: number, k: number, c: number) {
    this.x = v
    this.t = v
    this.v = 0
    this.k = k
    this.c = c
  }
  step(dt: number) {
    const a = -this.k * (this.x - this.t) - this.c * this.v
    this.v += a * dt
    this.x += this.v * dt
  }
  get moving() {
    return Math.abs(this.x - this.t) > 0.02 || Math.abs(this.v) > 0.05
  }
  snap(v = this.t) {
    this.x = this.t = v
    this.v = 0
  }
}

// stiffness / damping per property. Books are a little heavier than UI.
const TUNE = {
  x: [150, 21], y: [150, 21], z: [120, 19], lift: [210, 17],
  ry: [95, 17], rx: [140, 18], rz: [95, 17], sc: [130, 20],
  cover: [110, 17], tip: [300, 19], out: [300, 22], flat: [120, 20], fan: [120, 20],
  leaf: [230, 21],
} as const satisfies Record<string, readonly [number, number]> // prettier-ignore

const live = new Set<Book3D>()
let raf = 0,
  last = 0
const listeners = new Set<() => void>()
function frame(now: number) {
  raf = 0
  const dt = Math.min(0.05, (now - last) / 1000 || 0.016)
  last = now
  const sub = Math.max(1, Math.ceil(dt / (1 / 240)))
  for (const b of live) {
    let active = false
    for (let i = 0; i < sub; i++) active = b._step(dt / sub) || active
    b._apply()
    if (!active) {
      live.delete(b)
      b._rest()
    }
  }
  for (const fn of listeners) fn()
  if (live.size) raf = requestAnimationFrame(frame)
}
function wake(b: Book3D) {
  live.add(b)
  if (!raf) {
    last = performance.now()
    raf = requestAnimationFrame(frame)
  }
}
/** Call fn after every animation frame in which any book moved (for washes, hit areas…). */
export function onFrame(fn: () => void) {
  listeners.add(fn)
  return () => listeners.delete(fn)
}

/* ───────────────────────── camera (shared with the stage CSS) ───────────────────────── */

export interface Camera {
  P: number
  ox: number
  oy: number
}
export const camera: Camera = { P: 2400, ox: 0, oy: 0 }
/** Tell the object where the stage's vanishing point is, in stage pixels. Sets the CSS too. */
export function setCamera(stageEl: HTMLElement, { P = 2400, ox, oy }: { P?: number; ox: number; oy: number }) {
  Object.assign(camera, { P, ox, oy })
  stageEl.style.setProperty("--b3d-persp", P + "px")
  stageEl.style.setProperty("--b3d-ox", ox + "px")
  stageEl.style.setProperty("--b3d-oy", oy + "px")
}
type Vec3 = [number, number, number]
const proj = ([X, Y, Z]: Vec3, cam: Camera = camera): [number, number] => {
  const k = cam.P / (cam.P - Z)
  return [cam.ox + (X - cam.ox) * k, cam.oy + (Y - cam.oy) * k]
}

/* ───────────────────────── views: what is printed on which page ───────────────────────── */

export type View = { kind: "title" } | { kind: "spread"; spread: number } | { kind: "end" }
// A book is read as a list of views: the title spread, every photo spread, the end spread. A book not opened yet
// (no spreads) that says how many views it has (`views`) is counted by that.
export function viewsOf(book: Book): View[] {
  const n = !book.spreads.length && book.views ? Math.max(0, book.views - 2) : book.spreads.length
  return [{ kind: "title" }, ...Array.from({ length: n }, (_, i): View => ({ kind: "spread", spread: i })), { kind: "end" }]
}
// The page numbers on the left and the right of spread `i` (0: that side has no page). A sample book prints two
// pages a spread (1–2, 3–4…); a book whose first and last spreads are single pages (`singleEnds`, the product's)
// has 1 alone on the right, then 2–3, 4–5… and its last page alone on the left.
export function spreadPages(book: Book, i: number): { L: number; R: number } {
  if (!book.singleEnds) return { L: i * 2 + 1, R: i * 2 + 2 }
  if (i === 0) return { L: 0, R: 1 }
  if (i === viewsOf(book).length - 3) return { L: i * 2, R: 0 }
  return { L: i * 2, R: i * 2 + 1 }
}
// The pages of the whole book, as its spreads count them.
export function pagesTotal(book: Book): number {
  const n = viewsOf(book).length - 2
  if (!book.singleEnds) return n * 2
  return n <= 1 ? n : 2 * (n - 1)
}
export function viewLabel(book: Book, v: number): string {
  const views = viewsOf(book)
  const view = views[v]
  if (!view) return ""
  if (view.kind === "title") return "Title"
  if (view.kind === "end") return "End"
  const { L, R } = spreadPages(book, view.spread)
  return [L, R].filter((p) => p > 0).join("–")
}
const div = (cls: string, html?: string | null): HTMLDivElement => {
  const e = document.createElement("div")
  e.className = cls
  if (html != null) e.innerHTML = html
  return e
}
const ESC: Record<string, string> = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }
const esc = (s: unknown) => String(s).replace(/[&<>"]/g, (c) => ESC[c] ?? c)
const eager = <T extends ParentNode>(root: T): T => {
  for (const img of root.querySelectorAll("img")) {
    img.loading = "eager"
    img.decoding = "async"
  }
  return root
}
const endColor = (book: Book) => book.color || book.cover.color

// Which larger files exist. Until told otherwise every file a photo's `src` names is there; whoever mounts the site
// gives the whole rule (the kit's: the sample's host and its three books' 1600 files, `demo/books.ts` `sampleFiles`).
let hasFile: (url: string) => boolean = () => true
export function knowFiles(fn: (url: string) => boolean) {
  hasFile = fn
}
// swap a face's images for a larger file once the small one is no longer enough for the size it is shown at; a page
// drawn by its owner's face (`RenderOptions.face`) is asked again at `res` instead
const upgrade = (root: ParentNode, res: PhotoSize, from: PhotoSize) => {
  refaceAt(root, res)
  const tail = `-${String(from)}.webp`
  for (const img of root.querySelectorAll("img")) {
    // a narrower file lying under a picture on its way goes when the picture arrives (`arrive.ts`): not swapped
    if (!img.src.endsWith(tail) || img.dataset.hi || img.classList.contains("ps-pic-under") || img.closest("[data-face]")) continue
    const hi = img.src.slice(0, -tail.length) + "-" + String(res) + ".webp"
    if (!hasFile(hi)) continue
    img.dataset.hi = String(res)
    const pre = new Image()
    pre.src = hi
    ;(pre.decode ? pre.decode() : Promise.resolve()).then(() => (img.src = hi)).catch(() => {})
  }
}
/** The reader's zoom (Designer Spec rd-demo-book 2): its pages' pictures asked at 3840 where that file is there (the
 *  sample's host has it; the kit's own files stop at 1600), each swapped in once it has decoded. */
export const zoomFiles = (root: ParentNode) => upgrade(root, 3840, 1600)

export interface SideOptions {
  photosById: PhotosById
  res?: PhotoSize
  author?: string
  credit?: string
  /** Given, every page of every view is this face (`RenderOptions.face`); `null`: the paper alone. */
  face?: FaceOf | undefined
}
/** One page (side "L" or "R") of view v, as an element that fills its positioned parent. */
export function renderViewSide(book: Book, v: number, side: "L" | "R", { photosById, res = 640, author = "", credit = "", face }: SideOptions): HTMLElement {
  const view = viewsOf(book)[v]
  if (!view) return div("ps-b3d-paper")
  if (view.kind === "spread") return eager(renderPage(book, view.spread * 2 + (side === "R" ? 1 : 0), { photosById, res, face }))
  if (face) {
    const paper = div("ps-b3d-paper")
    holdFace(paper, side, res, (r) => face(book, v, side, r))
    return paper
  }
  if (view.kind === "title") return side === "L" ? endPaper(book) : titlePaper(book, author)
  return side === "R" ? endPaper(book) : colophonPaper(book, author, credit)
}
// the end paper: the book's colour
function endPaper(book: Book): HTMLElement {
  const e = div("ps-b3d-paper ps-b3d-paper-end")
  e.style.setProperty("--b3d-end", endColor(book))
  return e
}
// the title spread's right page
function titlePaper(book: Book, author: string): HTMLElement {
  return div(
    "ps-b3d-paper ps-b3d-paper-title",
    `<div class="ps-t${book.title.length > 16 ? " is-long" : ""}">${esc(book.title)}</div><div class="ps-r"></div>` +
      (author ? `<div class="ps-a">${esc(author)}</div>` : "") +
      `<div class="ps-y">${esc(book.year)}</div>`,
  )
}
// the end spread's left page
function colophonPaper(book: Book, author: string, credit: string): HTMLElement {
  const { w, h } = book.page
  return div(
    "ps-b3d-paper ps-b3d-paper-colophon",
    `<p class="ps-b3d-facts"><span>${esc(book.title)}</span>${author ? `<span>${esc(author)}</span>` : ""}<span>${esc(book.year)}</span></p>` +
      `<p class="ps-b3d-facts"><span>${book.pageCount || book.spreads.length * 2} pages</span><span>${w} × ${h} cm</span><span>lay-flat, hard cover</span></p>` +
      (credit ? `<p>${esc(credit)}</p>` : "") +
      `<p class="ps-b3d-made">Made with${logoInline("1.15em")}</p>`,
  )
}

/* ───────────────────────── the object ───────────────────────── */

export type PoseName = "spine" | "pile" | "facing" | "front" | "ajar" | "flat"
type Targets = Partial<Record<keyof Book3D["p"], number | null>>
export const POSES: Record<PoseName, { ry: number; rx: number; rz: number; cover: number; flat: number; fan: number }> = {
  spine: { ry: 90, rx: 0, rz: 0, cover: 0, flat: 0, fan: 0 },
  pile: { ry: 90, rx: 0, rz: -90, cover: 0, flat: 0, fan: 0 },
  facing: { ry: 24, rx: 0, rz: 0, cover: 0, flat: 0, fan: 0 },
  // shut and seen straight from the front: where the demo's gathering ends, in Finish's book (spec rd-demo 4.6)
  front: { ry: 0, rx: 0, rz: 0, cover: 0, flat: 0, fan: 0 },
  ajar: { ry: -10, rx: 0, rz: 0, cover: 158, flat: 0, fan: 1.5 },
  flat: { ry: 0, rx: 0, rz: 0, cover: 180, flat: 1, fan: 0 },
}
// the covers' raster scale while the book stands in the row: seen at 2° or less, a quarter of the layer loses nothing
// (kit-shelf-perf). On a software compositor (CI) the time to draw a row's frame follows the size of these edge-on
// layers, not the sliver they show: at 0.5 the covers were ~19 of 43 ms of draw per frame of 100 books on the wheel
// (perf-shelf-wheel-frames)
const ROW_COVER = 0.25
// a face's shade (the opacity of its black overlay) is written in steps of 1/256: less than one level on screen
const SHADE_STEPS = 256

const L = ((): [number, number, number] => {
  const v: [number, number, number] = [-0.2, -0.63, 0.75],
    n = Math.hypot(...v)
  return [v[0] / n, v[1] / n, v[2] / n]
})()
const AMBIENT = 0.52
const shadeOf = (nx: number, ny: number, nz: number) => {
  const d = Math.max(0, nx * L[0] + ny * L[1] + nz * L[2]) / L[2]
  return +((1 - Math.min(1, AMBIENT + (1 - AMBIENT) * d)) * 0.82).toFixed(3)
}
const rad = (d: number) => (d * Math.PI) / 180

export interface Book3DOptions {
  book: Book
  photosById: PhotosById
  cm?: number
  pagesToShow?: number
  author?: string
  credit?: string
  minSpineCm?: number
  shadowLayer?: HTMLElement | null
  /** The book's pages as their owner draws them (`SideOptions.face`). */
  face?: FaceOf
}
interface LeafEls {
  leaf: HTMLDivElement
  f: HTMLDivElement
  b: HTMLDivElement
  fc: HTMLDivElement
  bc: HTMLDivElement
}
type Handler = (arg: unknown, book: Book3D) => void
// what the leaves in the air throw on the pages either side, gathered leaf by leaf (Book3D._applyLeaves)
interface LeafCast {
  castR: number
  castL: number
  reachR: number
  reachL: number
  firstRight: number
  lastLeft: number
}
function tallyLeaf(cast: LeafCast, i: number, t: number, a: number, bow: number) {
  if (t < 0.02) {
    if (cast.firstRight < 0) cast.firstRight = i
  } else if (t > 0.98) cast.lastLeft = i
  else {
    // how far over the page the leaf reaches, and how much light it takes from it
    const up = Math.sin(rad(Math.min(180, a))),
      over = Math.abs(Math.cos(rad(a))) * bow
    if (a < 90 && up > 0.05) {
      cast.castR = Math.max(cast.castR, Math.min(1, up * 2.2))
      cast.reachR = Math.max(cast.reachR, over)
    } else if (a >= 90 && up > 0.05) {
      cast.castL = Math.max(cast.castL, Math.min(1, up * 2.2))
      cast.reachL = Math.max(cast.reachL, over)
    }
  }
}
// The two ends on screen of the edge the book stands on, for its ground shadow (Book3D._shadow)
function groundEnds(pts: Vec3[], cam: Camera): [[number, number], [number, number]] {
  let maxY = -1e9,
    minY = 1e9
  for (const p of pts) {
    maxY = Math.max(maxY, p[1])
    minY = Math.min(minY, p[1])
  }
  const thr = maxY - Math.max(3, 0.06 * (maxY - minY))
  // the points that touch the ground, on screen
  const base: [number, number][] = []
  let x0 = 1e9,
    x1 = -1e9
  for (const p of pts) {
    if (p[1] < thr) continue
    const q = proj(p, cam)
    base.push(q)
    x0 = Math.min(x0, q[0])
    x1 = Math.max(x1, q[0])
  }
  // The shadow lies along the near edge of the footprint. A book turned to the viewer has that edge
  // running into depth, so on screen it is not level: take its two ends (the lowest ground point on each
  // side) and lay the shadow from one to the other instead of drawing it flat under the lowest corner.
  const mid = (x0 + x1) / 2
  let Lq: [number, number] | null = null,
    Rq: [number, number] | null = null
  for (const q of base) {
    if (q[0] <= mid) {
      if (!Lq || q[1] > Lq[1]) Lq = q
    } else if (!Rq || q[1] > Rq[1]) Rq = q
  }
  if (!Lq || !Rq) Lq = Rq = base.reduce((m, q) => (q[1] > m[1] ? q : m))
  return [Lq, Rq]
}

export class Book3D {
  book: Book
  photosById: PhotosById
  author: string
  credit: string
  face?: FaceOf | undefined
  views: View[]
  N: number
  spineCm: number
  pose: PoseName
  // A page with two stages has two cameras (a row of spines below, a book in hand above): a book that does
  // not stand on the stage setCamera() was last called for is given its stage's camera here, { P, ox, oy }
  cam: Camera | null
  rp: number // riffle progress 0..1
  rs: number // raster scale: how much larger than their place in the book the covers and spine are laid out (see _raster)
  rsl: number // the same for the leaves and the pages under them
  rsc: number // and for the two covers, which follow rs once the book is out of the row
  handlers: Record<string, Handler[]>
  p: Record<"x" | "y" | "z" | "lift" | "ry" | "rx" | "rz" | "sc" | "cover" | "tip" | "out" | "flat" | "fan", Spring>
  leaf: Spring[]
  el: HTMLDivElement
  tipEl: HTMLDivElement
  body: HTMLDivElement
  front: HTMLDivElement
  frontOut: HTMLDivElement
  frontIn: HTMLDivElement
  leavesEl: HTMLDivElement
  blockFace: HTMLDivElement
  spineFace: HTMLDivElement
  shSoft?: HTMLDivElement
  shContact?: HTMLDivElement
  shadowK: number
  cm = 0
  pad = 0
  W = 0
  H = 0
  T = 0
  board = 0
  inset = 0
  Tb = 0
  gap = 0
  loose = false
  sample?: number[]
  leafEls: LeafEls[] | null = null
  frontCast?: HTMLDivElement
  blockCast?: HTMLDivElement
  private _sampleKey: string | null = null
  private _castOn: Partial<Record<"L" | "R", { el: HTMLElement | undefined; val: string; r: string }>> = {}
  private _forget = false
  private _sharp = false
  private _sharpSpine = false
  private _ajar?: boolean
  private _shelved?: boolean
  private _sq?: string
  private _waiters?: (() => void)[]
  private _rt?: ReturnType<typeof setTimeout>
  private _shade: Record<string, number> = {}

  constructor({ book, photosById, cm = 16, pagesToShow = 12, author = "", credit = "", minSpineCm = 0, shadowLayer = null, face: faceOf }: Book3DOptions) {
    this.book = book
    this.photosById = photosById
    this.author = author
    this.credit = credit
    this.face = faceOf
    this.views = viewsOf(book)
    this.N = Math.max(1, Math.min(pagesToShow, this.views.length - 1))
    this.spineCm = Math.max(minSpineCm, spineWidthCm({ ...book, pageCount: book.pageCount || book.spreads.length * 2 }))
    this.pose = "spine"
    this.cam = null
    this.rp = 0
    this.rs = 1
    this.rsl = 1
    this.rsc = 1
    this.handlers = {}

    const s = (name: keyof typeof TUNE, v: number) => new Spring(v, TUNE[name][0], TUNE[name][1])
    this.p = {
      x: s("x", 0), y: s("y", 0), z: s("z", 0), lift: s("lift", 0),
      ry: s("ry", 90), rx: s("rx", 0), rz: s("rz", 0), sc: s("sc", 1),
      cover: s("cover", 0), tip: s("tip", 0), out: s("out", 0), flat: s("flat", 0), fan: s("fan", 0),
    } // prettier-ignore
    this.leaf = []

    // DOM
    const el = (this.el = div("ps-b3d"))
    el.dataset.slug = book.slug
    el.style.setProperty("--b3d-cloth", book.cover.color)
    this.tipEl = div("ps-b3d-tip")
    this.body = div("ps-b3d-body")
    const face = (cls: string, child?: HTMLElement) => {
      const f = div("ps-b3d-face " + cls)
      if (child) f.append(child)
      return f
    }
    const cover = (f: "front" | "spine" | "back") => eager(renderCover(book, { photosById, face: f, res: 640 }))
    const side = (v: number, sd: "L" | "R") => renderViewSide(book, v, sd, { photosById, res: 640, author, credit, face: faceOf })

    this.front = div("ps-b3d-front")
    this.frontOut = face("ps-b3d-front-out", cover("front"))
    this.frontIn = face("ps-b3d-front-in", side(0, "L"))
    this.front.append(this.frontOut, this.frontIn, face("ps-b3d-edge ps-b3d-edge-fore"), face("ps-b3d-edge ps-b3d-edge-top"), face("ps-b3d-edge ps-b3d-edge-bot"))

    // a spine drawn thicker than it is printed (a pile on a phone) must not let its title outgrow its length
    const spine = cover("spine")
    const st = spine.querySelector<HTMLElement>(".ps-pb-spine-title")
    if (st && st.style.fontSize) st.style.fontSize = `min(var(--b3d-spine-cap, 100cqw), calc(var(--b3d-spine-len, 2000px) * var(--rs, 1)), ${st.style.fontSize})`
    const backEdges = div("ps-b3d-back-edges")
    backEdges.append(face("ps-b3d-edge ps-b3d-edge-fore"), face("ps-b3d-edge ps-b3d-edge-top"), face("ps-b3d-edge ps-b3d-edge-bot"))
    this.leavesEl = div("ps-b3d-leaves")
    this.blockFace = face("ps-b3d-block-face", side(this.views.length - 1, "R"))
    this.spineFace = face("ps-b3d-spine", spine)
    this.body.append(
      face("ps-b3d-back", cover("back")),
      face("ps-b3d-back-in"),
      backEdges,
      face("ps-b3d-paper-edge ps-b3d-block-fore"),
      face("ps-b3d-paper-edge ps-b3d-block-top"),
      face("ps-b3d-paper-edge ps-b3d-block-bot"),
      this.blockFace,
      this.leavesEl,
      this.spineFace,
      this.front,
    )
    this.tipEl.append(this.body)
    el.append(this.tipEl)

    if (shadowLayer) {
      this.shSoft = div("ps-b3d-shadow ps-b3d-shadow-soft")
      this.shContact = div("ps-b3d-shadow ps-b3d-shadow-contact")
      shadowLayer.append(this.shSoft, this.shContact)
    }
    this.shadowK = 1
    this.setSize(cm)
    this._raster(true) // sharp from the first frame; measured again whenever the book comes to rest
    this._apply()
  }

  /* size in px from a cm scale */
  setSize(cm: number, pad = 0) {
    this.cm = cm
    this.pad = pad // extra spine thickness in px (a pile on a phone: every lying book is a finger-sized target)
    const { w, h } = this.book.page
    this.W = Math.round(w * cm)
    this.H = Math.round(h * cm)
    this.T = Math.max(8, Math.round(this.spineCm * cm) + pad)
    this.board = Math.max(1.5, +(0.26 * cm).toFixed(2))
    this.inset = Math.max(1.5, +(0.3 * cm).toFixed(2))
    this.Tb = this.T - 2 * this.board
    this.gap = this.Tb / (this.N + 1)
    const st = this.el.style
    st.setProperty("--W", this.W + "px")
    st.setProperty("--H", this.H + "px")
    st.setProperty("--T", this.T + "px")
    st.setProperty("--board", this.board + "px")
    st.setProperty("--inset", this.inset + "px")
    st.setProperty("--Tb", this.Tb + "px")
    st.setProperty("--leaf-gap", Math.max(2, this.gap).toFixed(2) + "px")
    // the longest a spine title may be set: the spine's length less the year, over a rough width per letter.
    // (The year is one size on every spine, --b3d-year, so on a short spine it takes more than its usual share.)
    const c = this.book.cover
    const em = c.design === "B" ? 0.47 : c.design === "C" ? 0.56 : 0.8
    const room = `min(${(this.H * (c.design === "D" ? 0.68 : 0.76)).toFixed(1)}px, ${(this.H * 0.895).toFixed(1)}px - var(--b3d-year, 9px) * 2.7 - 5px)`
    st.setProperty("--b3d-spine-len", `calc(${room} / ${(Math.max(3, c.title.length) * em).toFixed(2)})`)
    wake(this)
  }

  /* leaves are mounted only for the book in hand */
  sampleFor(focusView: number | null = null): number[] {
    const V = this.views.length,
      N = this.N
    const a: number[] = []
    if (focusView == null || focusView <= 0 || focusView >= V - 1) {
      for (let k = 0; k <= N; k++) a.push(Math.round((k * (V - 1)) / N))
      return a
    }
    // keep the focused view on a leaf boundary, with evenly spaced samples either side of it
    const best = Math.max(1, Math.min(N - 1, Math.round((focusView / (V - 1)) * N)))
    for (let k = 0; k <= best; k++) a.push(Math.round((k * focusView) / best))
    for (let k = best + 1; k <= N; k++) a.push(focusView + Math.round(((k - best) * (V - 1 - focusView)) / (N - best)))
    return a
  }
  mountLeaves(focusView: number | null = null): number[] {
    const sample = this.sampleFor(focusView)
    const key = sample.join(",")
    if (this._sampleKey === key) return sample
    this._sampleKey = key
    this.sample = sample
    const opts = { photosById: this.photosById, res: 640 as const, author: this.author, credit: this.credit, face: this.face }
    dropFaces(this.leavesEl)
    dropFaces(this.frontIn)
    dropFaces(this.blockFace)
    this.leavesEl.textContent = ""
    const leafEls: LeafEls[] = (this.leafEls = [])
    for (let k = 0; k < this.N; k++) {
      const leaf = div("ps-b3d-leaf")
      const f = div("ps-b3d-face ps-b3d-leaf-front"),
        b = div("ps-b3d-face ps-b3d-leaf-back")
      const fc = div("ps-b3d-cast"),
        bc = div("ps-b3d-cast")
      f.append(renderViewSide(this.book, sample[k] ?? -1, "R", opts), fc)
      b.append(renderViewSide(this.book, sample[k + 1] ?? -1, "L", opts), bc)
      leaf.append(f, b)
      this.leavesEl.append(leaf)
      leafEls.push({ leaf, f, b, fc, bc })
      if (!this.leaf[k]) this.leaf[k] = new Spring(0, ...TUNE.leaf)
    }
    // what lies under everything, and inside the front cover
    this.frontCast = div("ps-b3d-cast")
    this.blockCast = div("ps-b3d-cast")
    this.frontIn.replaceChildren(renderViewSide(this.book, sample[0] ?? -1, "L", opts), this.frontCast)
    this.blockFace.replaceChildren(renderViewSide(this.book, sample[this.N] ?? -1, "R", opts), this.blockCast)
    this._castOn = {}
    wake(this)
    return sample
  }
  unmountLeaves() {
    if (!this.leafEls) return
    dropFaces(this.leavesEl)
    this.leavesEl.textContent = ""
    this.leafEls = null
    this._sampleKey = null
  }
  /** Swap the front cover's images for sharper ones once the book is in hand. (Also done by _raster when needed.) */
  sharpen(res: PhotoSize = 1600) {
    if (this._sharp) return
    this._sharp = true
    upgrade(this.frontOut, res, 640)
  }
  /* Sharpness. Every face is its own compositor layer, and a layer turned in perspective is not rasterised at the
     size the camera shows it. Chromium gives such a layer one texel per CSS pixel whatever the screen's pixel
     ratio (measured: a cover in hand on a 2x phone had 0.43 of the pixels it was shown with, 0.29 on a 3x one);
     other engines use the pixel ratio but not the scale the book is held at (sc). Either way it was a small
     picture stretched. So once the book is at rest its printed faces are laid out rs times larger and scaled
     back by 1/rs (book3d.css): the layer then holds a little more than one texel per screen pixel, which is what
     a face resampled at an angle needs to read as sharp. Images are swapped for the larger file on the same
     measure. Leaves get their own, smaller factor (rsl), and only while the book is out of the row. */
  _raster(first = false) {
    if (!first && (!this.el.isConnected || this.pose === "flat")) return
    const dpr = (typeof devicePixelRatio === "number" && devicePixelRatio) || 1
    const mag = this._mag(first)
    // leaves: only for a book out of the row; a dozen of them are drawn at once, so a phone gets less than a desk
    const out = this.pose !== "spine" && this.pose !== "pile"
    const [rs, rsl] = this._scales(dpr, mag, out)
    const st = this.el.style
    if (rs !== this.rs) {
      this.rs = rs
      st.setProperty("--rs", String(rs))
      st.setProperty("--irs", (1 / rs).toFixed(6))
    }
    // the covers of a book standing in the row or lying in the pile are seen edge-on: they stay small; in the row,
    // seen at 2° or less, a quarter size (ROW_COVER); the pile's top cover is seen from above and stays at 1
    this._covers(out ? rs : this.pose === "spine" ? ROW_COVER : 1)
    if (rsl !== this.rsl) {
      this.rsl = rsl
      st.setProperty("--rsl", String(rsl))
      st.setProperty("--irsl", (1 / rsl).toFixed(6))
    }
    if (first) return
    this._rasterFiles(mag * dpr, out)
  }
  // the larger files, once a face is shown at px screen pixels per layout pixel
  _rasterFiles(px: number, out: boolean) {
    // a spine shows its photo over the book's whole height: a strip of the 640 file's short side is not enough
    if (!this._sharpSpine && this.H * px > 460) {
      this._sharpSpine = true
      upgrade(this.spineFace, 1600, 640)
    }
    if (out && this.W * px > 600) this.sharpen()
  }
  // the camera's magnification of the book times the scale it is held at
  _mag(first: boolean) {
    // .ps-b3d is only translated, so its box on screen over its laid-out width is the camera's magnification
    const w = first ? 0 : this.el.getBoundingClientRect().width
    const P = (this.cam || camera).P
    const persp = first ? 1 : w > 0 ? w / this.W : P / Math.max(1, P - this.p.z.x - this.p.out.x)
    return Math.max(0.2, this.p.sc.x * persp)
  }
  // the raster scales [rs, rsl] for a magnification
  _scales(dpr: number, mag: number, out: boolean): [number, number] {
    const side = Math.max(this.W, this.H)
    const step = (v: number, cap: number) => Math.max(1, Math.min(Math.ceil(v * 4 - 0.02) / 4, cap))
    // 1.4 texels per screen pixel reads as sharp as flat type at 1x and 2x; a 3x screen needs a little more (measured)
    let rs = CHROMIUM ? step(dpr * mag * (dpr > 2.5 ? 1.75 : 1.4), Math.min(6.5, 2600 / side)) : step(mag * 1.05, 3)
    let rsl = !out ? 1 : CHROMIUM ? step(dpr * mag * 1.1, Math.min(4, (COARSE ? 720 : 1500) / side)) : step(mag * 1.05, 2)
    // going down a little is not worth laying the faces out again
    if (rs < this.rs && rs > this.rs * 0.74) rs = this.rs
    if (rsl < this.rsl && rsl > this.rsl * 0.74 && out) rsl = this.rsl
    return [rs, rsl]
  }

  _covers(v: number) {
    if (v === this.rsc) return
    this.rsc = v
    this.el.style.setProperty("--rsc", String(v))
    this.el.style.setProperty("--irsc", (1 / v).toFixed(6))
  }

  /* targets */
  to(targets: Targets, { immediate = false } = {}) {
    for (const k in targets) {
      const key = k as keyof Book3D["p"]
      const sp = this.p[key]
      const t = targets[key]
      if (!sp || t == null) continue
      sp.t = t
      if (immediate || REDUCED) sp.snap()
    }
    wake(this)
    return this
  }
  setPose(name: PoseName, { immediate = false, riffle = null }: { immediate?: boolean; riffle?: number | null } = {}) {
    this.pose = name
    // a book leaving the row shows its cover as it turns: have it sharp before it is seen, not after it lands
    if (name !== "spine" && name !== "pile" && this.rsc < this.rs) this._covers(this.rs)
    this.to(POSES[name], { immediate })
    if (name === "ajar" || name === "flat") this._forget = false
    else if (immediate || REDUCED || this.p.cover.x < 1) this.rp = 0
    // the turned leaves close with the cover; where the book was open is forgotten once it is shut
    else this._forget = true
    if (name !== "ajar") this.loose = false
    if (riffle != null) this.rp = riffle
    this._leafTargets(immediate)
    this._emit("pose", name)
    return this
  }
  /** Thumb-through: 0 = nothing turned, 1 = every leaf turned. */
  riffle(progress: number, { loose = false } = {}) {
    this.rp = Math.max(0, Math.min(1, progress))
    this.loose = loose
    this._leafTargets(false)
    wake(this)
  }
  /** Index into this.sample of the view under the thumb. */
  get thumb() {
    return Math.round(this.rp * this.N)
  }
  get thumbView() {
    return this.sample ? this.sample[this.thumb] : 0
  }
  _leafTargets(immediate: boolean) {
    const f = this.rp * this.N,
      N = this.N
    // loose: the thumb is moving, so a few leaves are in the air at once; otherwise one clean boundary
    const w = this.loose && this.pose === "ajar" ? 2.6 : 1
    for (const [i, sp] of this.leaf.entries()) {
      let t = w === 1 ? f - i : (f - i - 0.5) / w + 0.5
      if (f <= 0.02) t = 0
      else if (f >= N - 0.02) t = 1
      sp.t = Math.max(0, Math.min(1, t)) // turn fraction; angle is resolved in _apply
      if (immediate || REDUCED) sp.snap()
    }
  }

  on(ev: string, fn: Handler) {
    ;(this.handlers[ev] ||= []).push(fn)
    return this
  }
  _emit(ev: string, arg: unknown) {
    for (const fn of this.handlers[ev] || []) fn(arg, this)
  }
  /** Resolves when the object has come to rest (or after ms, whichever is first). */
  settled(ms = 1400): Promise<void> {
    return new Promise((res) => {
      const waiters = (this._waiters ||= [])
      const done = () => {
        clearTimeout(t)
        const i = waiters.indexOf(done)
        if (i >= 0) waiters.splice(i, 1)
        res()
      }
      const t = setTimeout(done, ms)
      waiters.push(done)
      if (!live.has(this)) done()
    })
  }
  _rest() {
    for (const fn of (this._waiters || []).slice()) fn()
    // not in the frame that ends a move: whoever waited for it (a reader taking over, say) goes first
    clearTimeout(this._rt)
    this._rt = setTimeout(() => !live.has(this) && this._raster(), 80)
  }

  _step(dt: number): boolean {
    let active = false
    for (const k in this.p) {
      const sp = this.p[k as keyof Book3D["p"]]
      if (sp.moving) {
        sp.step(dt)
        active = true
      } else if (sp.x !== sp.t) sp.snap()
    }
    // the ground is hard: a dropped book lands with a small knock, it does not sink and swing back
    const lf = this.p.lift
    if (lf.x < 0) {
      lf.x = 0
      lf.v = Math.abs(lf.v) > 400 ? -lf.v * 0.04 : 0
    }
    for (const sp of this.leaf) {
      if (Math.abs(sp.x - sp.t) > 0.0008 || Math.abs(sp.v) > 0.004) {
        sp.step(dt)
        active = true
      } else if (sp.x !== sp.t) sp.snap()
    }
    return active
  }

  _apply() {
    const p = this.p
    const cover = Math.max(0, p.cover.x)
    this._applyTransforms(cover)
    const ajar = cover > 0.4
    if (ajar !== this._ajar) {
      this._ajar = ajar
      this.el.classList.toggle("is-ajar", ajar)
    }
    this._applyShelved(ajar)
    if (!ajar && this._forget) {
      this._forget = false
      this.rp = 0
      for (const sp of this.leaf) sp.snap(0)
    }

    // leaves: all hinge on the cover's axis; turned ones rest fanned against the cover
    if (this.leafEls && ajar) this._applyLeaves(this.leafEls, cover)

    this._applyLight(cover, ajar)
    this._shadow()
  }

  // the transforms of the book, its tip, its body and its front cover
  _applyTransforms(cover: number) {
    const p = this.p,
      { H } = this
    const x = p.x.x,
      y = p.y.x,
      z = p.z.x,
      ry = p.ry.x
    this.el.style.transform = `translate3d(${x.toFixed(2)}px,${(y - H - p.lift.x).toFixed(2)}px,${(z + p.out.x).toFixed(2)}px)`
    this.tipEl.style.transform = Math.abs(p.tip.x) > 0.01 ? `rotateX(${(-p.tip.x).toFixed(2)}deg)` : ""
    const sc = p.sc.x
    this.body.style.transform =
      (Math.abs(p.rz.x) > 0.01 ? `rotateZ(${p.rz.x.toFixed(2)}deg) ` : "") +
      (Math.abs(p.rx.x) > 0.01 ? `rotateX(${p.rx.x.toFixed(2)}deg) ` : "") +
      `rotateY(${ry.toFixed(2)}deg)` +
      (Math.abs(sc - 1) > 0.0005 ? ` scale3d(${sc.toFixed(4)},${sc.toFixed(4)},${sc.toFixed(4)})` : "")
    this.front.style.transform = cover > 0.01 ? `rotateY(${(-cover).toFixed(2)}deg)` : ""
  }

  _applyShelved(ajar: boolean) {
    const p = this.p,
      { H } = this
    const y = p.y.x,
      z = p.z.x,
      ry = p.ry.x,
      sc = p.sc.x
    // standing still in the row with the eye between its foot and top: the back board's inner face is hidden by
    // the front board (book3d.css hides it then). Its own camera only: the global one may be the hand's.
    const still = (v: number) => Math.abs(v) <= 0.01
    const cam = this.cam
    const shelved =
      this.pose === "spine" &&
      !ajar &&
      Math.abs(ry - 90) <= 20 &&
      still(p.tip.x) &&
      still(p.rx.x) &&
      still(p.rz.x) &&
      still(p.lift.x) &&
      still(p.out.x) &&
      still(z) &&
      Math.abs(sc - 1) <= 0.0005 &&
      cam != null &&
      y - H < cam.oy &&
      cam.oy < y
    if (shelved !== this._shelved) {
      this._shelved = shelved
      this.el.classList.toggle("is-shelved", shelved)
    }
  }

  _applyLeaves(leafEls: LeafEls[], cover: number) {
    const p = this.p
    const fl = Math.max(0, Math.min(1, p.flat.x))
    const squash = 1 - 0.97 * fl
    // the inside of the cover comes up with the pages, or it would cover them when the book lies flat
    const sq = squash.toFixed(3)
    if (sq !== this._sq) {
      this._sq = sq
      this.el.style.setProperty("--sq", sq)
    }
    const fan = p.fan.x
    const cast: LeafCast = { castR: 0, castL: 0, reachR: 0, reachL: 0, firstRight: -1, lastLeft: -1 }
    for (const [i, els] of leafEls.entries()) {
      const sp = this.leaf[i]
      if (!sp) continue
      const t = sp.x
      const { a, bow } = this._applyLeaf(i, els, t, cover, fan, fl, squash, leafEls.length)
      tallyLeaf(cast, i, t, a, bow)
    }
    // the pages on either side receive the shadow of whatever is in the air above them
    this._cast("R", cast.firstRight >= 0 ? leafEls[cast.firstRight]?.fc : this.blockCast, cast.castR * (1 - fl), cast.reachR)
    this._cast("L", cast.lastLeft >= 0 ? leafEls[cast.lastLeft]?.bc : this.frontCast, cast.castL * (1 - fl), cast.reachL)
  }

  // one leaf's transform and shades; returns its angle and bow
  _applyLeaf(i: number, { leaf, f, b }: LeafEls, t: number, cover: number, fan: number, fl: number, squash: number, n: number) {
    const p = this.p
    const restAngle = Math.max(0, cover - (i + 1) * fan - 0.6 * (1 - fl) - 0.03)
    const e = t * t * (3 - 2 * t)
    // unturned leaves lift a little as the thumb gets near, so the block looks loose
    const lift = t <= 0 ? Math.max(0, 1 - (i - this.rp * this.N)) * 1.3 * (1 - p.flat.x) : 0
    const a = e * restAngle + lift
    const d = (this.board + this.gap * (i + 1)) * squash + 0.35
    // paper in the air bows: seen from the front it reaches less far than a stiff board would
    const bow = 1 - 0.4 * Math.sin(Math.PI * Math.max(0, Math.min(1, t))) ** 2 * (1 - p.flat.x)
    // a leaf with another lying on it stops a hair short, so its edge never shows past the one on top
    const under = i + 1 < n ? 0.016 * Math.max(0, Math.min(1, this.leaf[i + 1]?.x ?? 0)) : 0
    const sx = bow - under
    leaf.style.transform = `rotateY(${(-a).toFixed(2)}deg) translateZ(${(-d).toFixed(2)}px)` + (sx < 0.999 ? ` scaleX(${sx.toFixed(4)})` : "")
    // same light as the boards: a leaf in the air turns away from it and comes back
    const la = rad(p.ry.x - a),
      sn = Math.sin(la),
      cs = Math.cos(la)
    // paper in the air curls away from the light at the hinge, however it faces
    const curl = 0.13 * Math.sin(Math.PI * Math.max(0, Math.min(1, t))) * (1 - fl)
    f.style.setProperty("--sh", Math.min(0.4, shadeOf(sn, 0, cs) * 0.9 + 0.012 * (1 - fl) + curl).toFixed(3))
    b.style.setProperty("--sh", Math.min(0.4, shadeOf(-sn, 0, -cs) * 0.9 + 0.012 * (1 - fl) + curl).toFixed(3))
    return { a, bow }
  }

  // the shades of the boards and the page block
  _applyLight(cover: number, ajar: boolean) {
    const p = this.p,
      ry = p.ry.x
    // light
    const c = Math.cos(rad(ry)),
      s = Math.sin(rad(ry))
    const st = this.el.style
    // every write restyles the whole book (the shades are inherited), so a shade is written only when it moves by a
    // step the eye could see: 1/256 of the black overlay is under one level of any face (kit-shelf-unseen-faces)
    const set = (k: string, v: number) => {
      const q = Math.round(v * SHADE_STEPS) / SHADE_STEPS
      if (this._shade[k] !== q) {
        this._shade[k] = q
        st.setProperty("--" + k, String(q))
      }
    }
    const ca = rad(ry - cover)
    set("sh-front", shadeOf(Math.sin(ca), 0, Math.cos(ca)))
    // the front board's inner face is not drawn while the book is shut (book3d.css): its shade waits until it opens
    if (ajar) set("sh-inner", Math.min(0.3, shadeOf(-Math.sin(ca), 0, -Math.cos(ca)) * 0.6 + 0.03 * (1 - p.flat.x)))
    set("sh-spine", shadeOf(-c, 0, s))
    set("sh-back", shadeOf(-s, 0, -c))
    set("sh-page", Math.min(0.14, shadeOf(s, 0, c) * 0.9))
    set("sh-fore", Math.min(0.5, shadeOf(c, 0, -s) + 0.08))
    set("sh-top", 0.04)
    set("sh-bot", 0.5)
  }

  _cast(side: "L" | "R", el: HTMLElement | undefined, v: number, reach = 0) {
    const on = this._castOn
    const cur = on[side]
    if (cur && cur.el !== el && cur.el) cur.el.style.opacity = "0"
    const val = v < 0.02 ? "0" : v.toFixed(2)
    const r = (reach * 100).toFixed(0)
    if (!cur || cur.el !== el || cur.val !== val || cur.r !== r) {
      if (el) {
        el.style.opacity = val
        el.style.setProperty("--reach", r + "%")
      }
      on[side] = { el, val, r }
    }
  }

  /* stage-space geometry */
  _corner(lx: number, ly: number, lz: number): Vec3 {
    const p = this.p,
      sc = p.sc.x
    const X = lx * sc,
      Y = (ly - this.H) * sc,
      Z = (lz + this.T / 2) * sc
    const ry = rad(p.ry.x),
      rx = rad(p.rx.x),
      rz = rad(p.rz.x)
    const x1 = X * Math.cos(ry) + Z * Math.sin(ry),
      z1 = -X * Math.sin(ry) + Z * Math.cos(ry)
    const y2 = Y * Math.cos(rx) - z1 * Math.sin(rx),
      z2 = Y * Math.sin(rx) + z1 * Math.cos(rx)
    const x3 = x1 * Math.cos(rz) - y2 * Math.sin(rz),
      y3 = x1 * Math.sin(rz) + y2 * Math.cos(rz)
    return [p.x.x + x3, p.y.x + y3, p.z.x + p.out.x - this.T / 2 + z2]
  }
  _points(): Vec3[] {
    const { W, H, T } = this
    const pts: Vec3[] = []
    for (const lx of [0, W]) for (const ly of [0, H]) for (const lz of [0, -T]) pts.push(this._corner(lx, ly, lz))
    const cover = this.p.cover.x
    if (cover > 1) {
      const cx = W * Math.cos(rad(cover)),
        cz = W * Math.sin(rad(cover))
      pts.push(this._corner(cx, 0, cz), this._corner(cx, H, cz))
    }
    return pts
  }
  /** Bounding box on screen (stage pixels). */
  rect() {
    let x0 = 1e9,
      y0 = 1e9,
      x1 = -1e9,
      y1 = -1e9
    for (const pt of this._points()) {
      const [sx, sy] = proj([pt[0], pt[1] - this.p.lift.x, pt[2]], this.cam || camera)
      x0 = Math.min(x0, sx)
      x1 = Math.max(x1, sx)
      y0 = Math.min(y0, sy)
      y1 = Math.max(y1, sy)
    }
    return { left: x0, top: y0, right: x1, bottom: y1, width: x1 - x0, height: y1 - y0 }
  }
  _shadow() {
    if (!this.shSoft || !this.shContact) return
    const [Lq, Rq] = groundEnds(this._points(), this.cam || camera)
    const w = Math.max(8, Math.hypot(Rq[0] - Lq[0], Rq[1] - Lq[1]))
    const ang = Lq === Rq ? 0 : Math.atan2(Rq[1] - Lq[1], Rq[0] - Lq[0])
    const lift = Math.max(0, this.p.lift.x)
    // lying flat or standing the book touches the ground along an edge; in between it is in the air
    const air = Math.abs(Math.sin(rad(2 * this.p.rz.x)))
    const fade = this.shadowK * (1 - Math.min(1, this.p.flat.x * 1.2)) * (1 / (1 + lift / 90)) * (1 - air)
    const spread = 1 + Math.min(lift, 200) / 260
    // light from above-left: the soft shadow falls a little to the right
    const sw = w * 1.18 * spread + 30
    // an edge that runs into depth is seen a little from above, so more of the shadow shows in front of it
    const drop = 6 * Math.min(1, Math.abs(ang) / 0.05)
    const at = `translate(${Lq[0].toFixed(1)}px,${Lq[1].toFixed(1)}px) rotate(${ang.toFixed(4)}rad) `
    this.shSoft.style.transform = at + `translate(${(-(sw - w) / 2 + 9).toFixed(1)}px,${(drop - 20).toFixed(1)}px) scale(${(sw / 100).toFixed(3)},${spread.toFixed(3)})`
    this.shSoft.style.width = "100px"
    this.shSoft.style.opacity = (0.75 * fade).toFixed(3)
    this.shContact.style.transform = at + `translate(-3px,${(drop * 0.4 - 4.5).toFixed(1)}px) scale(${((w + 8) / 100).toFixed(3)},1)`
    this.shContact.style.width = "100px"
    this.shContact.style.opacity = (fade * (lift > 2 ? 0 : 1)).toFixed(3)
  }

  /** How much of a ground shadow the book throws (0 = none: a book that is not on the page just now). */
  setShadow(k: number) {
    this.shadowK = k
    this._shadow()
  }

  destroy() {
    live.delete(this)
    clearTimeout(this._rt)
    dropFaces(this.el)
    this.el.remove()
    this.shSoft?.remove()
    this.shContact?.remove()
  }
}

/** Contract entry point. */
export function createBook3D(opts: Book3DOptions) {
  const b = new Book3D(opts)
  return b
}
