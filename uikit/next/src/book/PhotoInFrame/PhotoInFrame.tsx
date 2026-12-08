import { type PointerEvent, useCallback, useEffect, useLayoutEffect, useRef, useState } from "react"
import { PhotoBar, ZOOM_MAX, ZOOM_MIN, type PhotoBarToggle } from "../../frame/PhotoBar/PhotoBar"
import { levelBox, placePhotoBar, type Box, type PhotoBarPlace } from "../../frame/PhotoBar/placePhotoBar"
import type { Frame } from "../demo/layouts"
import type { Crop } from "../SpreadPaper/SpreadPaper"
import "./PhotoInFrame.css"

const pct = (f: number) => `${(f * 100).toFixed(3)}%`
const rect = (el: Element): Box => el.getBoundingClientRect()

/** The crop kept inside what no paper shows: the photo moves at most half of what its zoom adds on each side. */
export function clampCrop(c: Crop): Crop {
  const zoom = Math.max(ZOOM_MIN, Math.min(ZOOM_MAX, c.zoom))
  const room = (zoom / 100 - 1) / 2
  const keep = (v: number) => Math.max(-room, Math.min(room, v))
  return { zoom, x: keep(c.x), y: keep(c.y), turn: c.turn }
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
  /** The frame's turn in degrees about its middle (Designer spec rd-demo-1 4.3; Design alone sets it): the ring
   *  turns with the frame, the bar stays level by the frame's level box, a drag moves the photo along the frame's
   *  own axes. */
  angle?: number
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
}

/** A photo selected in its frame in Arrange (spec rd-book 3 `PhotoInFrame`, hand-off 4.4; Studio kit.css `.k-sel`,
 *  `03`, `03d`): a 2 px ink ring around the frame and rd-frame's `PhotoBar` centred on the photo, its lower edge
 *  10 px inside the photo's (`placePhotoBar`). Zoom in the bar, then a drag moves the photo under its frame, which
 *  stays; the open hand over it, the closed hand while it moves. Esc lets it go (first Caption or Replace off).
 *  Stands in the paper's box, over the spread. */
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
  angle = 0,
}: PhotoInFrameProps) {
  const ring = useRef<HTMLDivElement>(null)
  const bar = useRef<HTMLDivElement>(null)
  const drag = useRef<Drag | null>(null)
  const [moving, setMoving] = useState(false)
  const [pos, setPos] = useState<{ x: number; y: number; place: PhotoBarPlace } | null>(null)

  // the bar's place on the table (clear of the bar under the spread), in the paper's box: by the frame's level box
  // (its fractions on the paper's rect), never by the turned ring's bounding box
  const place = useCallback(() => {
    const [r, b] = [ring.current, bar.current]
    const paper = r?.parentElement
    const table = r?.closest(".pk-ontable")
    if (!r || !b || !paper || !table) return
    const under = r.closest(".pk-table")?.querySelector(".pk-spreadbar")
    const [t, pp] = [rect(table), rect(paper)]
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

  const down = (e: PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0 || missing) return
    e.currentTarget.setPointerCapture(e.pointerId)
    drag.current = { id: e.pointerId, x: e.clientX, y: e.clientY, from: crop, moved: false }
  }
  const move = (e: PointerEvent<HTMLDivElement>) => {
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
    const { dx, dy } = alongFrame(e.clientX - d.x, e.clientY - d.y, angle)
    onGesture("move")
    onMove(clampCrop({ ...d.from, x: d.from.x + dx / (frame.w * pp.width), y: d.from.y + dy / (frame.h * pp.height) }))
  }
  const up = (e: PointerEvent<HTMLDivElement>) => {
    const d = drag.current
    if (!d || d.id !== e.pointerId) return
    drag.current = null
    if (!d.moved) return
    setMoving(false)
    onGesture("end")
    onMoved(d.from)
  }

  return (
    <>
      <div
        ref={ring}
        className="pk-pif"
        role="img"
        aria-label={`${label}, selected`}
        data-moving={moving ? "" : undefined}
        data-missing={missing ? "" : undefined}
        style={{
          left: pct(frame.x),
          top: pct(frame.y),
          width: pct(frame.w),
          height: pct(frame.h),
          ...(angle ? { rotate: `${String(angle)}deg` } : {}),
        }}
        onPointerDown={down}
        onPointerMove={move}
        onPointerUp={up}
        onPointerCancel={up}
      />
      <PhotoBar
        ref={bar}
        zoom={crop.zoom}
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
