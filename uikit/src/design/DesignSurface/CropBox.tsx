import { type CSSProperties, type PointerEvent, type ReactNode, useEffect, useRef, useState } from "react"
import { place } from "../../book/place"
import { ExtentCorners } from "../../book/PhotoExtent/PhotoExtent"
import {
  alongFrame,
  middleOf,
  type PannedPhoto,
  type PhotoCorner,
  photoUnder,
  sized,
} from "../../book/PhotoInFrame/PhotoInFrame"
import type { Crop } from "../../book/SpreadPaper/Slot"
import type { Frame } from "../../book/types"
import { dragged, wheeled } from "../demo/crop"

interface Drag {
  id: number
  x: number
  y: number
  from: Crop
  /** The drawn photo under the box at the press (`photoUnder`). */
  photo: PannedPhoto | null
}

/** A corner of the extent held (rd-design-3 3.2): the crop at the press and the table it marks. */
interface Sizing {
  id: number
  x: number
  y: number
  from: Crop
  corner: PhotoCorner
  table: Element | null
}

export interface CropBoxProps {
  /** The frame's box (fractions of what it stands on). */
  frame: Frame
  /** The photo's crop as it stands. */
  crop: Crop
  /** The frame's size on the screen and its turn, to read a drag in the frame's own axes. */
  screen: { w: number; h: number }
  angle: number
  /** The photo's whole extent (Designer spec rd-design-3 3.2): its photo box in the frame's fractions, the extent's
   *  place in that box (`extentPlace`) and its size there (fractions of the box), the file (ratio, focus) and its
   *  Fit. A press on it moves the photo as a press on the frame does; its corners size it. */
  extent?:
    | { box: Frame; place: CSSProperties; size: { w: number; h: number }; photo: PannedPhoto; contain: boolean }
    | undefined
  /** A picture of the photo's whole extent, drawn in the extent's box under its corners (as `PhotoInFrame`'s
   *  `picture`, rd-prod-w3 KD2). The kit passes none: its pale photo is the surface's `PhotoExtent`, under the
   *  frames' boxes. */
  picture?: ReactNode
  /** The photo moves or zooms: the change is given the crop as it stands. */
  onMove: (change: (c: Crop) => Crop) => void
}

/** The photo of a frame in crop (hand-off rd-design 4.5 *Crop*; Designer spec rd-design 4.5; D20): a press box over
 *  the frame, the open hand over it and the closed one while a drag moves the photo under the frame, which stays; a
 *  wheel zooms it (Ctrl + wheel stays the camera's). Its press is its own: the table's drag never starts.
 *  The photo's extent (rd-design-3 3.2) is a second press box in it, so a press there is the frame's own (`[data-crop]`
 *  holds it) and reads the photo at the frame's middle; a wheel over the extent but off the frame is the camera's.
 *  Its four corners size the photo (`sized`): the opposite corner stays, Alt the middle; not an Undo step (3.3). */
export function CropBox({ frame, crop, screen, angle, extent, picture, onMove }: CropBoxProps) {
  const box = useRef<HTMLDivElement>(null)
  const drag = useRef<Drag | null>(null)
  const sizing = useRef<Sizing | null>(null)
  const [moving, setMoving] = useState(false)

  // the wheel needs a listener that may stop the page's scroll and the camera's pan; on the frame's own box only
  useEffect(() => {
    const el = box.current
    if (!el) return
    const wheel = (e: WheelEvent) => {
      if (e.ctrlKey || e.metaKey) return
      const m = middleOf(el)
      const { dx, dy } = alongFrame(e.clientX - m.x, e.clientY - m.y, angle)
      if (Math.abs(dx) > screen.w / 2 || Math.abs(dy) > screen.h / 2) return
      e.preventDefault()
      e.stopPropagation()
      onMove((c) => wheeled(c, e.deltaY))
    }
    el.addEventListener("wheel", wheel, { passive: false })
    return () => el.removeEventListener("wheel", wheel)
  }, [onMove, angle, screen.w, screen.h])

  // a corner let go some other way (crop ended under the pointer): the table's cursor goes with it
  useEffect(
    () => () => {
      sizing.current?.table?.removeAttribute("data-sizing")
    },
    [],
  )

  const down = (e: PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0) return
    e.stopPropagation()
    e.currentTarget.setPointerCapture(e.pointerId)
    const m = middleOf(e.currentTarget)
    drag.current = { id: e.pointerId, x: e.clientX, y: e.clientY, from: crop, photo: photoUnder(m.x, m.y) }
    setMoving(true)
  }
  const press = (corner: PhotoCorner, e: PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0) return
    e.stopPropagation()
    e.currentTarget.setPointerCapture(e.pointerId)
    const table = e.currentTarget.closest(".pk-design-table")
    table?.setAttribute("data-sizing", corner)
    sizing.current = { id: e.pointerId, x: e.clientX, y: e.clientY, from: crop, corner, table }
  }
  const move = (e: PointerEvent<HTMLDivElement>) => {
    const s = sizing.current
    if (s?.id === e.pointerId && extent) {
      const at = { w: screen.w * extent.box.w, h: screen.h * extent.box.h }
      const [dx, dy, alt] = [e.clientX - s.x, e.clientY - s.y, e.altKey]
      onMove(() => sized(s.from, s.corner, dx, dy, at, angle, extent.photo, extent.contain, alt))
      return
    }
    const d = drag.current
    if (d?.id !== e.pointerId) return
    const [dx, dy] = [e.clientX - d.x, e.clientY - d.y]
    onMove(() => dragged(d.from, dx, dy, screen.w, screen.h, angle, d.photo))
  }
  const up = (e: PointerEvent<HTMLDivElement>) => {
    if (sizing.current?.id === e.pointerId) {
      sizing.current.table?.removeAttribute("data-sizing")
      sizing.current = null
      return
    }
    if (drag.current?.id !== e.pointerId) return
    drag.current = null
    setMoving(false)
  }
  return (
    <div
      ref={box}
      className="pk-design-crop"
      data-crop=""
      data-moving={moving ? "" : undefined}
      style={place(frame)}
      onPointerDown={down}
      onPointerMove={move}
      onPointerUp={up}
      onPointerCancel={up}
    >
      {extent ? (
        <div className="pk-design-crop-at" style={place(extent.box)}>
          <div className="pk-design-crop-extent" style={extent.place}>
            {picture}
            <ExtentCorners
              sides={{ w: extent.size.w * screen.w * extent.box.w, h: extent.size.h * screen.h * extent.box.h }}
              onPress={press}
            />
          </div>
        </div>
      ) : null}
    </div>
  )
}
