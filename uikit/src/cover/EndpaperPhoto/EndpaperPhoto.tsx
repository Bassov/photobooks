import { type CSSProperties, type PointerEvent, useRef, useState } from "react"
import { clampCrop } from "../../book/PhotoInFrame/PhotoInFrame"
import type { Crop } from "../../book/SpreadPaper/SpreadPaper"
import { PhotoBar } from "../../frame/PhotoBar/PhotoBar"
import { groundOf, Picture } from "../../ui/Picture/Picture"
import { toneOf } from "../photoTone"
import type { EndpaperPhoto as Photo, EndpaperPhotoState } from "./useEndpaperPhoto"
import "./EndpaperPhoto.css"

/** A drag crops after 4 px (spec rd-cover 4.3, rd-book 4.3). */
const DRAG_PX = 4

const pct = (f: number) => `${(f * 100).toFixed(3)}%`

/** A quarter turn: the image sized as its place turned (the crop's box is a size container), so it covers it again. */
function turned(turn: number): CSSProperties | undefined {
  const q = turn % 4
  if (q === 0) return undefined
  const rotate = `${String(q * 90)}deg`
  if (q === 2) return { rotate }
  return { width: "100cqh", height: "100cqw", left: "50%", top: "50%", translate: "-50% -50%", rotate }
}

/** The photo across an endpaper (Studio kit.css `.k-endphoto`, kit.js `endpaperEl`; hand-off rd-cover 4.5, 4.6):
 *  the whole sheet (or cell), `object-fit: cover` around its focus point; the sheet's crop zooms, moves and turns it
 *  under the sheet. It lies under the fold, which its sheet draws after it. While its picture is on its way the
 *  photo's tone shows (Designer Spec rd-demo-book-1 3): on the crop's box, which the clamped crop keeps over the
 *  whole sheet, so the Endpapers screen's sheet and the Whole book's cell (rd-book's) both take it. */
export function EndpaperImage({ photo }: { photo: Photo }) {
  const { crop, focus } = photo
  return (
    <span
      className="pk-endphoto"
      style={{
        ...groundOf(toneOf(photo.src)),
        transform: `translate(${pct(crop.x)}, ${pct(crop.y)}) scale(${String(crop.zoom / 100)})`,
      }}
    >
      <Picture
        src={photo.src}
        alt=""
        draggable={false}
        decoding="async"
        style={{ objectPosition: `${String(focus.x * 100)}% ${String(focus.y * 100)}%`, ...turned(crop.turn) }}
      />
    </span>
  )
}

interface Drag {
  id: number
  x: number
  y: number
  from: Crop
  box: DOMRect
  moved: boolean
}

/** The endpaper's photo selected (Studio `34b`, kit.css `.k-coversel`, `.k-endsheet .pbar`; hand-off rd-cover 4.5):
 *  2 px ink around the whole sheet, no handles, and the frame's `PhotoBar` without `Caption`, centred 12 px under
 *  the sheet's top. Ink on a book of any colour: the photo is its ground (rd-cover-2 4.10.1). A drag on it moves the
 *  photo inside the sheet. Stands beside the sheet's paper, which clips. */
export function EndpaperSelection({ photo }: { photo: EndpaperPhotoState }) {
  const drag = useRef<Drag | null>(null)
  const [moving, setMoving] = useState(false)
  if (!photo.selected) return null

  const down = (e: PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0) return
    e.currentTarget.setPointerCapture(e.pointerId)
    const box = e.currentTarget.getBoundingClientRect()
    drag.current = { id: e.pointerId, x: e.clientX, y: e.clientY, from: photo.crop, box, moved: false }
  }
  const move = (e: PointerEvent<HTMLDivElement>) => {
    const d = drag.current
    if (!d || d.id !== e.pointerId) return
    const dx = e.clientX - d.x
    const dy = e.clientY - d.y
    if (!d.moved) {
      if (Math.hypot(dx, dy) < DRAG_PX) return
      d.moved = true
      setMoving(true)
    }
    photo.move(clampCrop({ ...d.from, x: d.from.x + dx / d.box.width, y: d.from.y + dy / d.box.height }))
  }
  const up = (e: PointerEvent<HTMLDivElement>) => {
    const d = drag.current
    if (!d || d.id !== e.pointerId) return
    drag.current = null
    if (d.moved) setMoving(false)
  }
  return (
    <div className="pk-endphoto-sel">
      <div
        className="pk-endphoto-ring"
        data-moving={moving ? "" : undefined}
        onPointerDown={down}
        onPointerMove={move}
        onPointerUp={up}
        onPointerCancel={up}
      />
      <PhotoBar
        zoom={photo.crop.zoom}
        onZoomChange={photo.zoom}
        on={photo.on}
        onOnChange={photo.setOn}
        onLetGo={photo.letGo}
        onRotate={photo.rotate}
        onRemove={photo.remove}
        caption={false}
        place="upper"
        style={{ left: "50%", top: 12, translate: "-50% 0" }}
      />
    </div>
  )
}
