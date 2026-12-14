import { type PointerEvent, type ReactNode, useCallback, useEffect, useLayoutEffect, useRef, useState } from "react"
import { PhotoBar, ZOOM_MAX, ZOOM_MIN, type PhotoBarToggle } from "../../frame/PhotoBar/PhotoBar"
import { levelBox, placePhotoBar, type Box, type PhotoBarPlace } from "../../frame/PhotoBar/placePhotoBar"
import { ExtentCorners, extentPlace, PhotoExtent, usePhotoRatio } from "../PhotoExtent/PhotoExtent"
import { paperSrc } from "../SpreadPaper/paperSrc"
import { type Crop, straightenScale } from "../SpreadPaper/Slot"
import type { Frame } from "../types"
import "./PhotoInFrame.css"

const pct = (f: number) => `${(f * 100).toFixed(3)}%`
const rect = (el: Element): Box => el.getBoundingClientRect()

/** The crop kept inside what no paper shows: the photo moves at most half of what its zoom adds on each side. */
export function clampCrop(c: Crop): Crop {
  const zoom = Math.max(ZOOM_MIN, Math.min(ZOOM_MAX, c.zoom))
  const room = (zoom / 100 - 1) / 2
  const keep = (v: number) => Math.max(-room, Math.min(room, v))
  return { ...c, zoom, x: keep(c.x), y: keep(c.y) }
}

/** The wheel's gain: 100 px of wheel zoom the photo 10 % of itself, in or out. */
const WHEEL_GAIN = 1.1
const WHEEL_PX = 100

/** The zoom after a wheel of `deltaY` px (down zooms out), in whole per cent, 100–400. */
export const wheelZoom = (zoom: number, deltaY: number): number =>
  Math.max(ZOOM_MIN, Math.min(ZOOM_MAX, Math.round(zoom * WHEEL_GAIN ** (-deltaY / WHEEL_PX))))

/** The drawn photo under a pan: its file's width over height and the point it shows (`object-position`). */
export interface PannedPhoto {
  ratio: number
  focus: { x: number; y: number }
}

/** Below this slack (of the frame) an axis has nothing to move. */
const NO_SLACK = 0.005
const clamp01 = (v: number) => Math.max(0, Math.min(1, v))

/** The photo dragged `dxPx`, `dyPx` screen px over its frame `box` (screen px) turned `angle` (Designer spec
 *  demo-behaviour 3.2): the move first uses the room the zoom gives, the rest moves the photo's focus point over
 *  the slack its cover leaves. `photo` null: the room alone. */
export function panned(
  from: Crop,
  dxPx: number,
  dyPx: number,
  box: { w: number; h: number },
  angle: number,
  photo: PannedPhoto | null,
): Crop {
  const { dx: u, dy: v } = alongFrame(dxPx, dyPx, angle)
  const want = { x: from.x + u / box.w, y: from.y + v / box.h }
  const { x, y } = clampCrop({ ...from, x: want.x, y: want.y })
  const [rx, ry] = [(want.x - x) * box.w, (want.y - y) * box.h]
  if (!photo || (rx === 0 && ry === 0)) return { ...from, x, y }
  const s = ((from.straighten ?? 0) * Math.PI) / 180
  let p = rx * Math.cos(s) + ry * Math.sin(s)
  let q = -rx * Math.sin(s) + ry * Math.cos(s)
  const t = ((from.turn % 4) + 4) % 4
  ;[p, q] = [
    [p, q],
    [q, -p],
    [-p, -q],
    [-q, p],
  ][t] as [number, number]
  if (from.flipH) p = -p
  if (from.flipV) q = -q
  const [bw, bh] = t % 2 === 1 ? [box.h, box.w] : [box.w, box.h]
  const cx = Math.max(1, (photo.ratio * bh) / bw)
  const cy = Math.max(1, bw / (photo.ratio * bh))
  const zk = (from.zoom / 100) * straightenScale(from.straighten ?? 0, box.w / box.h)
  const f = from.focus ?? photo.focus
  const focus = {
    x: cx - 1 >= NO_SLACK ? clamp01(f.x - p / ((cx - 1) * bw * zk)) : f.x,
    y: cy - 1 >= NO_SLACK ? clamp01(f.y - q / ((cy - 1) * bh * zk)) : f.y,
  }
  return { ...from, x, y, focus }
}

/** The photo's whole extent: its middle from the photo box's middle and its size, as fractions of the box's own
 *  width and height, and its straighten turn in degrees. */
export interface Extent {
  cx: number
  cy: number
  w: number
  h: number
  turn: number
}

/** The photo's whole extent as `SlotPhoto` draws it (Designer spec rd-design-3 2.1), in a photo box `aspect` wide
 *  over high: its file's cover (or `contain`) size from its focus, flipped and turned in its own axes, then moved,
 *  straightened and zoomed by the crop. */
export function extentOf(crop: Crop, aspect: number, photo: PannedPhoto, contain: boolean): Extent {
  const t = ((crop.turn % 4) + 4) % 4
  const odd = t % 2 === 1
  const [bw, bh] = odd ? [1, aspect] : [aspect, 1]
  const fit = contain ? Math.min : Math.max
  const kx = fit(1, (photo.ratio * bh) / bw)
  const ky = fit(1, bw / (photo.ratio * bh))
  const [pw, ph] = [kx * bw, ky * bh]
  const f = crop.focus ?? photo.focus
  let ox = (1 - kx) * bw * (f.x - 0.5)
  let oy = (1 - ky) * bh * (f.y - 0.5)
  if (crop.flipH) ox = -ox
  if (crop.flipV) oy = -oy
  for (let i = 0; i < t; i++) [ox, oy] = [-oy, ox]
  const [sw, sh] = odd ? [ph, pw] : [pw, ph]
  const s = crop.straighten ?? 0
  const z = (crop.zoom / 100) * (s ? straightenScale(s, aspect) : 1)
  const a = (s * Math.PI) / 180
  const [rx, ry] = [ox * Math.cos(a) - oy * Math.sin(a), ox * Math.sin(a) + oy * Math.cos(a)]
  return { cx: crop.x + (z * rx) / aspect, cy: crop.y + z * ry, w: (z * sw) / aspect, h: z * sh, turn: s }
}

/** A corner of the photo's extent as seen. */
export type PhotoCorner = "nw" | "ne" | "se" | "sw"

const CORNER_SIGN: Readonly<Record<PhotoCorner, readonly [number, number]>> = {
  nw: [-1, -1],
  ne: [1, -1],
  se: [1, 1],
  sw: [-1, 1],
}

/** How far a kept corner may stray, in screen px, and how many halvings find the limit. */
const HOLD_PX = 0.25
const HALVINGS = 12

/** The photo sized by a corner of its extent dragged `dxPx`, `dyPx` screen px (Designer spec rd-design-3 2.2): the
 *  opposite corner stays (`alt`: the middle), the zoom follows the drag along the corner's diagonal, kept to 0.01 %
 *  within 100–400; where the room (or the photo's slack) ends before the zoom does, the corner stops there. `box` is
 *  the photo box in screen px, `angle` the frame's turn; `from` is the crop at the press. */
export function sized(
  from: Crop,
  corner: PhotoCorner,
  dxPx: number,
  dyPx: number,
  box: { w: number; h: number },
  angle: number,
  photo: PannedPhoto,
  contain: boolean,
  alt: boolean,
): Crop {
  const aspect = box.w / box.h
  const e = extentOf(from, aspect, photo, contain)
  const [sx, sy] = CORNER_SIGN[corner]
  const f = alongFrame(dxPx, dyPx, angle)
  const { dx: u, dy: v } = alongFrame(f.dx, f.dy, e.turn)
  const k = alt ? 0.5 : 1
  const [ax, ay] = [sx * k * e.w * box.w, sy * k * e.h * box.h]
  const q = ((ax + u) * ax + (ay + v) * ay) / (ax * ax + ay * ay)
  const wanted = Math.round(Math.max(ZOOM_MIN, Math.min(ZOOM_MAX, from.zoom * q)) * 100) / 100
  // the kept point (the opposite corner, or the middle) of a crop's extent, in the frame's axes, px
  const anchor = (c: Crop) => {
    const x = extentOf(c, aspect, photo, contain)
    const [ox, oy] = alt ? [0, 0] : [(-sx * x.w * box.w) / 2, (-sy * x.h * box.h) / 2]
    const a = (x.turn * Math.PI) / 180
    return {
      x: x.cx * box.w + ox * Math.cos(a) - oy * Math.sin(a),
      y: x.cy * box.h + ox * Math.sin(a) + oy * Math.cos(a),
    }
  }
  const kept = anchor(from)
  const at = (z: number) => {
    const p = anchor({ ...from, zoom: z })
    return panned({ ...from, zoom: z }, kept.x - p.x, kept.y - p.y, box, 0, contain ? null : photo)
  }
  const holds = (c: Crop) => {
    const p = anchor(c)
    return Math.abs(p.x - kept.x) <= HOLD_PX && Math.abs(p.y - kept.y) <= HOLD_PX
  }
  const whole = at(wanted)
  if (holds(whole)) return whole
  let [lo, hi] = [from.zoom, wanted]
  for (let i = 0; i < HALVINGS; i++) {
    const mid = (lo + hi) / 2
    if (holds(at(mid))) lo = mid
    else hi = mid
  }
  return at(lo)
}

/** The photo drawn under the screen point (`.pk-slot img`), as `panned` reads it; none, or shown whole (`Fit`):
 *  `null`. */
export function photoUnder(px: number, py: number): PannedPhoto | null {
  const img = document.elementsFromPoint(px, py).find((e) => e.matches(".pk-slot img"))
  if (!(img instanceof HTMLImageElement)) return null
  // the ratio from the data (a photo still on its way pans too: Designer Spec rd-demo-book-1 3); the file's own
  // only where the data has none
  const ratio = Number(img.dataset.ratio) || img.naturalWidth / img.naturalHeight
  if (!(ratio > 0 && Number.isFinite(ratio))) return null
  const cs = getComputedStyle(img)
  if (cs.objectFit === "contain") return null
  const [fx, fy] = cs.objectPosition.split(" ").map((v) => (v.endsWith("%") ? parseFloat(v) / 100 : 0.5))
  return { ratio, focus: { x: fx ?? 0.5, y: fy ?? 0.5 } }
}

/** The middle of an element's box on the screen. */
export const middleOf = (el: Element): { x: number; y: number } => {
  const r = el.getBoundingClientRect()
  return { x: r.x + r.width / 2, y: r.y + r.height / 2 }
}

export interface PhotoInFrameProps {
  frame: Frame
  crop: Crop
  /** The photo's words for the ring (its alt). */
  label: string
  on: PhotoBarToggle | null
  onOnChange: (on: PhotoBarToggle | null) => void
  onZoom: (zoom: number) => void
  /** The photo moves (each pointer move, already kept inside the frame). */
  onMove: (crop: Crop) => void
  /** The move ended; `from` is the crop it started at (one step of Undo). */
  onMoved: (from: Crop) => void
  /** The gesture for the status line: `move` while the photo moves, `end` when it is let go. */
  onGesture: (phase: "move" | "end") => void
  onRotate: () => void
  onRemove: () => void
  onLetGo: () => void
  /** The photo's file is missing (rd-book Spec 4.8): the ring, and a bar of `Replace` and `Remove` only; nothing
   *  to move. */
  missing?: boolean
  /** The photo's file and its own focus: while selected its whole extent shows pale past the frame, its corners
   *  size it (Designer spec rd-design-3 3.5). None, or `missing`: no extent. */
  photo?: { src: string; focus: { x: number; y: number } } | undefined
  /** The frame's turn in degrees about its middle (Designer spec rd-demo-1 4.3; Design alone sets it): the ring
   *  turns with the frame, the bar stays level by the frame's level box, a drag moves the photo along the frame's
   *  own axes. */
  angle?: number
  /** The picture of the photo's pale extent, drawn in place of `PhotoExtent`'s own `img` (rd-prod-w2 §3 K5). None:
   *  the extent draws `photo.src` itself. */
  picture?: ReactNode
}

/** The pointer's move `(dx, dy)` on the screen as a move along a frame turned `angle` degrees (spec rd-demo-1 4.3):
 *  `(dx·cos a + dy·sin a, −dx·sin a + dy·cos a)`. */
export function alongFrame(dx: number, dy: number, angle: number): { dx: number; dy: number } {
  const a = (angle * Math.PI) / 180
  const [cos, sin] = [Math.cos(a), Math.sin(a)]
  return { dx: dx * cos + dy * sin, dy: -dx * sin + dy * cos }
}

interface Drag {
  id: number
  x: number
  y: number
  from: Crop
  moved: boolean
  /** The drawn photo under the ring at the press (`photoUnder`). */
  photo: PannedPhoto | null
}

/** A corner of the extent held (rd-design-3 3.2, 3.5): the crop at the press, the file read, moved or not. */
interface Sizing {
  id: number
  x: number
  y: number
  from: Crop
  corner: PhotoCorner
  photo: PannedPhoto
  moved: boolean
}

/** The whole photo box, for the extent drawn in a box of the frame's own place. */
const WHOLE: Frame = { x: 0, y: 0, w: 1, h: 1 }

/** A photo selected in its frame in Arrange (spec rd-book 3 `PhotoInFrame`, hand-off 4.4; Studio kit.css `.k-sel`,
 *  `03`, `03d`): a 2 px ink ring around the frame and rd-frame's `PhotoBar` centred on the photo, its lower edge
 *  10 px inside the photo's (`placePhotoBar`). Zoom in the bar, then a drag moves the photo under its frame, which
 *  stays; the open hand over it, the closed hand while it moves. Esc lets it go (first Caption or Replace off).
 *  Stands in the paper's box, over the spread.
 *  With its file there (Designer spec rd-design-3 3.5) the photo's whole extent shows as in Design's Crop: pale past
 *  the frame, under the ring, over the table past the paper; a press on it is the ring's (it never reaches the
 *  paper), its four corners size the photo (`sized`), one drag one step of Undo. */
export function PhotoInFrame({
  frame,
  crop,
  label,
  on,
  onOnChange,
  onZoom,
  onMove,
  onMoved,
  onGesture,
  onRotate,
  onRemove,
  onLetGo,
  missing,
  photo,
  angle = 0,
  picture,
}: PhotoInFrameProps) {
  const ring = useRef<HTMLDivElement>(null)
  const bar = useRef<HTMLDivElement>(null)
  const drag = useRef<Drag | null>(null)
  const sizing = useRef<Sizing | null>(null)
  const [moving, setMoving] = useState(false)
  const [pos, setPos] = useState<{ x: number; y: number; place: PhotoBarPlace } | null>(null)
  // the paper's size on the screen: the frame's own size (its aspect, the extent's sides) follows from it
  const [paperPx, setPaperPx] = useState<{ w: number; h: number } | null>(null)

  // the photo's whole extent (rd-design-3 3.5): its file, read once, and where the crop puts it in the frame
  const src = photo && !missing ? paperSrc(photo.src) : null
  const ratio = usePhotoRatio(src)
  const boxPx = paperPx ? { w: frame.w * paperPx.w, h: frame.h * paperPx.h } : null
  const file = photo && src !== null && ratio !== null ? { src, ratio, focus: photo.focus } : null
  const aspect = boxPx && boxPx.h > 0 ? boxPx.w / boxPx.h : null
  const extent = file && aspect ? extentOf(crop, aspect, file, false) : null

  // the bar's place on the table (clear of the bar under the spread), in the paper's box: by the frame's level box
  // (its fractions on the paper's rect), never by the turned ring's bounding box
  const place = useCallback(() => {
    const [r, b] = [ring.current, bar.current]
    const paper = r?.parentElement
    const table = r?.closest(".pk-ontable")
    if (!r || !b || !paper || !table) return
    const under = r.closest(".pk-table")?.querySelector(".pk-spreadbar")
    const [t, pp] = [rect(table), rect(paper)]
    setPaperPx((was) => (was?.w === pp.width && was.h === pp.height ? was : { w: pp.width, h: pp.height }))
    const p = placePhotoBar(
      levelBox(frame, pp, angle),
      t,
      { width: b.offsetWidth, height: b.offsetHeight },
      under ? rect(under) : null,
    )
    setPos({ x: p.x + t.x - pp.x, y: p.y + t.y - pp.y, place: p.place })
  }, [frame, angle])

  useLayoutEffect(() => {
    place()
    const ro = new ResizeObserver(place)
    for (const el of [ring.current, bar.current, ring.current?.closest(".pk-ontable")]) if (el) ro.observe(el)
    return () => ro.disconnect()
  }, [place])

  // Esc with the focus anywhere but the bar (the bar answers its own): Caption or Replace off, else let go
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return
      if (on === null) onLetGo()
      else onOnChange(null)
    }
    window.addEventListener("keydown", onKey)
    return () => window.removeEventListener("keydown", onKey)
  }, [on, onLetGo, onOnChange])

  // a wheel over the photo zooms it (spec demo-behaviour 3.2; Ctrl / ⌘ + wheel stays the camera's); over the pale
  // part off the frame it is the page's (rd-design-3 3.2)
  const zoom = crop.zoom
  useEffect(() => {
    const el = ring.current
    if (!el || missing) return
    const wheel = (e: WheelEvent) => {
      if (e.ctrlKey || e.metaKey) return
      const m = middleOf(el)
      const { dx, dy } = alongFrame(e.clientX - m.x, e.clientY - m.y, angle)
      if (Math.abs(dx) > el.offsetWidth / 2 || Math.abs(dy) > el.offsetHeight / 2) return
      e.preventDefault()
      e.stopPropagation()
      onZoom(wheelZoom(zoom, e.deltaY))
    }
    el.addEventListener("wheel", wheel, { passive: false })
    return () => el.removeEventListener("wheel", wheel)
  }, [missing, onZoom, zoom, angle])

  const down = (e: PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0 || missing) return
    e.currentTarget.setPointerCapture(e.pointerId)
    const m = middleOf(e.currentTarget)
    const photo = photoUnder(m.x, m.y)
    drag.current = { id: e.pointerId, x: e.clientX, y: e.clientY, from: crop, moved: false, photo }
  }
  // a corner of the extent pressed (rd-design-3 3.2): it sizes the photo, the opposite corner kept (Alt the middle)
  const press = (corner: PhotoCorner, e: PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0 || !file) return
    e.stopPropagation()
    e.currentTarget.setPointerCapture(e.pointerId)
    sizing.current = { id: e.pointerId, x: e.clientX, y: e.clientY, from: crop, corner, photo: file, moved: false }
  }
  const move = (e: PointerEvent<HTMLDivElement>) => {
    const s = sizing.current
    if (s?.id === e.pointerId) {
      const paper = e.currentTarget.parentElement
      if (!paper || (e.clientX === s.x && e.clientY === s.y && !s.moved)) return
      s.moved = true
      const pp = rect(paper)
      const box = { w: frame.w * pp.width, h: frame.h * pp.height }
      onGesture("move")
      onMove(sized(s.from, s.corner, e.clientX - s.x, e.clientY - s.y, box, angle, s.photo, false, e.altKey))
      return
    }
    const d = drag.current
    if (!d || d.id !== e.pointerId) return
    const paper = e.currentTarget.parentElement
    if (!paper) return
    if (!d.moved) {
      if (e.clientX === d.x && e.clientY === d.y) return
      d.moved = true
      setMoving(true)
    }
    // the frame's own size (its fractions of the paper, as it lies level) and the move along its own axes
    const pp = rect(paper)
    const box = { w: frame.w * pp.width, h: frame.h * pp.height }
    onGesture("move")
    onMove(panned(d.from, e.clientX - d.x, e.clientY - d.y, box, angle, d.photo))
  }
  const up = (e: PointerEvent<HTMLDivElement>) => {
    const s = sizing.current
    if (s?.id === e.pointerId) {
      sizing.current = null
      if (!s.moved) return
      onGesture("end")
      onMoved(s.from)
      return
    }
    const d = drag.current
    if (!d || d.id !== e.pointerId) return
    drag.current = null
    if (!d.moved) return
    setMoving(false)
    onGesture("end")
    onMoved(d.from)
  }

  const turn = angle ? { rotate: `${String(angle)}deg` } : {}
  const spot = { left: pct(frame.x), top: pct(frame.y), width: pct(frame.w), height: pct(frame.h), ...turn }
  return (
    <>
      {file && aspect && extent ? (
        // under the ring (z-index 1): the pale photo and its 1 px line, over the paper and the table past it
        <div className="pk-pif-extent" style={spot}>
          <PhotoExtent frame={WHOLE} photo={file} crop={crop} contain={false} aspect={aspect} picture={picture} />
        </div>
      ) : null}
      <div
        ref={ring}
        className="pk-pif"
        role="img"
        aria-label={`${label}, selected`}
        data-moving={moving ? "" : undefined}
        data-missing={missing ? "" : undefined}
        style={spot}
        onPointerDown={down}
        onPointerMove={move}
        onPointerUp={up}
        onPointerCancel={up}
      >
        {extent && boxPx ? (
          // the extent's press box (the ring's own press, so its click never reaches the paper) and its corners
          <div className="pk-pif-at" style={extentPlace(extent)}>
            <ExtentCorners sides={{ w: extent.w * boxPx.w, h: extent.h * boxPx.h }} onPress={press} />
          </div>
        ) : null}
      </div>
      <PhotoBar
        ref={bar}
        zoom={Math.round(crop.zoom)}
        onZoomChange={onZoom}
        on={on}
        onOnChange={onOnChange}
        onLetGo={onLetGo}
        onRotate={onRotate}
        onRemove={onRemove}
        missing={missing}
        place={pos?.place ?? "lower"}
        style={pos ? { left: pos.x, top: pos.y } : { visibility: "hidden" }}
      />
    </>
  )
}
