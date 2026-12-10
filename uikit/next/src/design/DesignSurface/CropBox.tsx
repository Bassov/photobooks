import { type PointerEvent, useEffect, useRef, useState } from "react"
import type { Frame } from "../../book/demo/layouts"
import { middleOf, type PannedPhoto, photoUnder } from "../../book/PhotoInFrame/PhotoInFrame"
import type { Crop } from "../../book/SpreadPaper/SpreadPaper"
import { dragged, wheeled } from "../demo/crop"
import { place } from "../demo/place"

interface Drag {
  id: number
  x: number
  y: number
  from: Crop
  /** The drawn photo under the box at the press (`photoUnder`). */
  photo: PannedPhoto | null
}

export interface CropBoxProps {
  /** The frame's box (fractions of what it stands on). */
  frame: Frame
  /** The photo's crop as it stands. */
  crop: Crop
  /** The frame's size on the screen and its turn, to read a drag in the frame's own axes. */
  screen: { w: number; h: number }
  angle: number
  /** The photo moves or zooms: the change is given the crop as it stands. */
  onMove: (change: (c: Crop) => Crop) => void
}

/** The photo of a frame in crop (hand-off rd-design 4.5 *Crop*; Designer spec rd-design 4.5; D20): a press box over
 *  the frame, the open hand over it and the closed one while a drag moves the photo under the frame, which stays; a
 *  wheel zooms it (Ctrl + wheel stays the camera's). Its press is its own: the table's drag never starts. */
export function CropBox({ frame, crop, screen, angle, onMove }: CropBoxProps) {
  const box = useRef<HTMLDivElement>(null)
  const drag = useRef<Drag | null>(null)
  const [moving, setMoving] = useState(false)

  // the wheel needs a listener that may stop the page's scroll and the camera's pan
  useEffect(() => {
    const el = box.current
    if (!el) return
    const wheel = (e: WheelEvent) => {
      if (e.ctrlKey || e.metaKey) return
      e.preventDefault()
      e.stopPropagation()
      onMove((c) => wheeled(c, e.deltaY))
    }
    el.addEventListener("wheel", wheel, { passive: false })
    return () => el.removeEventListener("wheel", wheel)
  }, [onMove])

  const down = (e: PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0) return
    e.stopPropagation()
    e.currentTarget.setPointerCapture(e.pointerId)
    const m = middleOf(e.currentTarget)
    drag.current = { id: e.pointerId, x: e.clientX, y: e.clientY, from: crop, photo: photoUnder(m.x, m.y) }
    setMoving(true)
  }
  const move = (e: PointerEvent<HTMLDivElement>) => {
    const d = drag.current
    if (d?.id !== e.pointerId) return
    const [dx, dy] = [e.clientX - d.x, e.clientY - d.y]
    onMove(() => dragged(d.from, dx, dy, screen.w, screen.h, angle, d.photo))
  }
  const up = (e: PointerEvent<HTMLDivElement>) => {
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
    />
  )
}
