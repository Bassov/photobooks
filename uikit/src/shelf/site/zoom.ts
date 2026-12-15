// Zoom (spec rd-shelf 4.5, hand-off 4.4): the open book larger than the box, `z` in [1, 3]. `+` and `−` step × and
// ÷ 1.5 about the box's middle over `--t-move`; Ctrl with the wheel zooms about the pointer at once
// (`z × exp(−deltaY × 0.01)`, the product's wheel factor); a pinch by the ratio of the fingers' distance about their
// middle. Under 1.02 when a gesture ends (the wheel: 160 ms without an event) it returns to fit. Zoomed, the bar and
// the strip step away (opacity 0 and `inert`), one bar at the foot says the size (`ps-zoombar`, the Studio's
// `sk-zoombar`), a drag moves the book, kept so that the box's middle never leaves it, and a click turns nothing.
// The Studio's `editor/full/screens/_shelf.js` `zoom`, `zoomBar`; `editor/full/shelf-kit.css` `.sk-zoom*`.
import type { SiteBox } from "./root"

const MAX = 3
/** `+` and `−` multiply and divide by this. */
export const STEP = 1.5
/** Under this when a gesture ends the book returns to fit. */
const SNAP = 1.02
/** The wheel's gesture ends after this long without an event. */
const WHEEL_END = 160
/** A wheel line, in px (the product's `wheelFactor`). */
const LINE = 16

/** A rect in the root's own pixels, as the reader lays it out at fit. */
export interface Rect {
  x: number
  y: number
  w: number
  h: number
}

export interface ZoomOptions {
  /** The reader's front: `is-zoomed` is set here and the zoom bar stands in it. */
  front: HTMLElement
  /** Where the book is pressed and the wheel turned: the reader's `.ps-rd-area`. */
  area: HTMLElement
  /** What zoom moves: the reader's camera, wrapped in `.ps-zoomed`. */
  cam: HTMLElement
  /** The parts that step away while zoomed (the bar, the foot with its strip). */
  away: HTMLElement[]
  box: () => SiteBox
  /** What is shown at fit (the spread, or the page on a narrow box): the pan's limit and the scenario's point. */
  shown: () => Rect
  /** A pointer's place in the root's own pixels. */
  local: (e: { clientX: number; clientY: number }) => { x: number; y: number }
  /** Zoom is possible now (revealed, All pages closed, not the end card). */
  allowed: () => boolean
  /** Zoom begins: Play stops and a page in the hand is let go. */
  onStart: () => void
  reduced: boolean
}

export interface Zoom {
  readonly on: boolean
  readonly z: number
  /** × `k` about the box's middle, over `--t-move`. */
  by: (k: number) => void
  /** `z` with the point `at` of the shown rect (0..1 across, down) in the box's middle; without it, about the middle. */
  to: (z: number, at?: readonly [number, number]) => void
  /** Back to fit: eased (`0`, Esc, Fit, a reader key) or at once (open, close, resize). */
  fit: (eased?: boolean) => void
  destroy: () => void
}

const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v))

export function createZoom({ front, area, cam, away, box, shown, local, allowed, onStart, reduced }: ZoomOptions): Zoom {
  // the Studio's `.sk-zoomed`: the camera inside a layer that takes the zoom's one transform
  const layer = document.createElement("div")
  layer.className = "ps-zoomed"
  cam.before(layer)
  layer.append(cam)

  const bar = document.createElement("div")
  bar.className = "ps-zoombar"
  bar.setAttribute("role", "group")
  bar.setAttribute("aria-label", "Zoom")
  bar.hidden = true
  bar.innerHTML = `<span class="ps-zoom-n"></span><i aria-hidden="true"></i><button class="ps-zoom-fit" type="button">Fit</button>`
  front.append(bar)
  const n = bar.querySelector<HTMLElement>(".ps-zoom-n") as HTMLElement
  const fitBtn = bar.querySelector<HTMLButtonElement>(".ps-zoom-fit") as HTMLButtonElement

  // the transform: a point p of the box at fit is drawn at t + z p
  let z = 1,
    tx = 0,
    ty = 0,
    on = false,
    wheelTimer: ReturnType<typeof setTimeout> | undefined
  // the pointers on the book; a pinch holds the fitted point under the fingers' middle
  const pts = new Map<number, { x: number; y: number }>()
  let pinch: { d0: number; z0: number; px: number; py: number } | null = null,
    pan: { id: number; x: number; y: number; tx: number; ty: number } | null = null

  function draw(eased: boolean) {
    layer.classList.toggle("is-easing", eased && !reduced)
    layer.style.transform = z === 1 && tx === 0 && ty === 0 ? "" : `translate(${tx.toFixed(2)}px, ${ty.toFixed(2)}px) scale(${z.toFixed(4)})`
    n.textContent = `${Math.round(z * 100)} %`
  }
  /** The book never leaves the box's middle: on each axis the middle stays inside the shown rect. */
  function keep() {
    if (z === 1) {
      tx = ty = 0
      return
    }
    const r = shown(),
      B = box()
    const axis = (t: number, mid: number, a: number, len: number) => {
      const lo = mid - z * (a + len),
        hi = mid - z * a
      return lo <= hi ? clamp(t, lo, hi) : (lo + hi) / 2
    }
    tx = axis(tx, B.w / 2, r.x, r.w)
    ty = axis(ty, B.h / 2, r.y, r.h)
  }
  function state(zoomed: boolean) {
    if (zoomed === on) return
    on = zoomed
    if (on) {
      // the parts that step away take no focus: a focused command hands it to the reader first
      if (away.some((el) => el.contains(document.activeElement))) front.focus({ preventScroll: true })
      onStart()
    }
    // the zoom bar goes away with zoom: Fit pressed with the pointer hands its focus to the reader, or keys stop
    if (!on && bar.contains(document.activeElement)) front.focus({ preventScroll: true })
    front.classList.toggle("is-zoomed", on)
    for (const el of away) el.inert = on
    bar.hidden = !on
    if (!on) {
      pinch = pan = null
      area.classList.remove("is-panning")
    }
  }
  /** `z` about the point (cx, cy) of the box: the fitted point under it stays under it. */
  function about(nz: number, cx: number, cy: number, eased: boolean) {
    nz = clamp(nz, 1, MAX)
    const px = (cx - tx) / z,
      py = (cy - ty) / z
    z = nz
    tx = cx - z * px
    ty = cy - z * py
    keep()
    state(z > 1)
    draw(eased)
  }
  function fit(eased = true) {
    clearTimeout(wheelTimer)
    if (!on && z === 1 && tx === 0 && ty === 0) return
    z = 1
    tx = ty = 0
    state(false)
    draw(eased)
  }
  /** A gesture has ended: just over fit is fit. */
  function settle() {
    if (on && z < SNAP) fit()
  }

  const off: (() => void)[] = []
  const listen = <K extends keyof HTMLElementEventMap>(ev: K, fn: (e: HTMLElementEventMap[K]) => void, o: AddEventListenerOptions) => {
    area.addEventListener(ev, fn, o)
    off.push(() => area.removeEventListener(ev, fn, o))
  }
  const middle = () => {
    const [a, b] = [...pts.values()]
    // both callers hold two pointers or more
    if (!a || !b) return { x: 0, y: 0, d: 1 }
    return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, d: Math.hypot(a.x - b.x, a.y - b.y) || 1 }
  }
  function startPan(id: number) {
    const p = pts.get(id)
    if (!p) return
    pan = { id, x: p.x, y: p.y, tx, ty }
    area.classList.add("is-panning")
  }
  // capture, and registered before the reader's own: a press on the zoomed book, or a second finger, is the zoom's
  listen(
    "pointerdown",
    (e) => {
      if (e.button > 0 || (e.target as Element).closest("button")) return
      // a mouse never pinches: at fit its press is the reader's alone
      if (e.pointerType === "mouse" && !on) return
      pts.set(e.pointerId, local(e))
      if (pts.size === 2 && allowed()) {
        const m = middle()
        pinch = { d0: m.d, z0: z, px: (m.x - tx) / z, py: (m.y - ty) / z }
        pan = null
        clearTimeout(wheelTimer)
        onStart()
      } else if (!on || pts.size > 2) return
      else startPan(e.pointerId)
      if (e.pointerType === "mouse") {
        // no native focus on a prevented press: the reader takes it, so its keys keep working
        e.preventDefault()
        if (!front.contains(document.activeElement)) front.focus({ preventScroll: true })
      }
      e.stopImmediatePropagation()
      try {
        area.setPointerCapture(e.pointerId)
      } catch {
        /* the pointer is gone already */
      }
    },
    { capture: true },
  )
  listen(
    "pointermove",
    (e) => {
      if (!pts.has(e.pointerId)) return
      const p = local(e)
      pts.set(e.pointerId, p)
      if (pinch && pts.size >= 2) {
        const m = middle()
        z = clamp((pinch.z0 * m.d) / pinch.d0, 1, MAX)
        tx = m.x - z * pinch.px
        ty = m.y - z * pinch.py
        keep()
        state(z > 1)
        draw(false)
      } else if (pan && pan.id === e.pointerId) {
        tx = pan.tx + p.x - pan.x
        ty = pan.ty + p.y - pan.y
        keep()
        draw(false)
      }
    },
    { capture: true },
  )
  const up = (e: PointerEvent) => {
    if (!pts.delete(e.pointerId)) return
    if (pinch && pts.size < 2) {
      pinch = null
      settle()
      // one finger left on the zoomed book carries on as a drag
      const [rest] = pts.keys()
      if (on && rest != null) startPan(rest)
    } else if (pan?.id === e.pointerId) {
      pan = null
      area.classList.remove("is-panning")
    }
  }
  listen("pointerup", up, { capture: true })
  listen("pointercancel", up, { capture: true })
  listen(
    "wheel",
    (e) => {
      const unit = e.deltaMode === 1 ? LINE : e.deltaMode === 2 ? box().h : 1
      if (e.ctrlKey) {
        // Ctrl with the wheel (a trackpad's pinch comes so too): about the pointer, at once
        if (!allowed()) return
        e.preventDefault()
        const p = local(e)
        about(z * Math.exp(-e.deltaY * unit * 0.01), p.x, p.y, false)
        clearTimeout(wheelTimer)
        wheelTimer = setTimeout(settle, WHEEL_END)
      } else if (on) {
        // zoomed, the wheel (a two-finger swipe) moves the book
        e.preventDefault()
        tx -= e.deltaX * unit
        ty -= e.deltaY * unit
        keep()
        draw(false)
      }
    },
    { passive: false },
  )
  const ended = (e: TransitionEvent) => {
    if (e.target === layer) layer.classList.remove("is-easing")
  }
  layer.addEventListener("transitionend", ended)
  fitBtn.addEventListener("click", () => fit())
  draw(false)

  return {
    get on() {
      return on
    },
    get z() {
      return z
    },
    by(k) {
      if (!allowed() && !on) return
      const B = box()
      about(z * k, B.w / 2, B.h / 2, true)
      settle()
    },
    to(nz, at) {
      if (!allowed()) return
      const B = box()
      if (!at) return about(nz, B.w / 2, B.h / 2, false)
      const r = shown()
      z = clamp(nz, 1, MAX)
      tx = B.w / 2 - z * (r.x + r.w * at[0])
      ty = B.h / 2 - z * (r.y + r.h * at[1])
      keep()
      state(z > 1)
      draw(false)
    },
    fit,
    destroy() {
      clearTimeout(wheelTimer)
      for (const f of off) f()
      layer.removeEventListener("transitionend", ended)
      bar.remove()
    },
  }
}
