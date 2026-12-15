import { type CSSProperties, type PointerEvent, type ReactNode, useRef, useState } from "react"
import { clampCrop } from "../../book/PhotoInFrame/PhotoInFrame"
import type { Crop } from "../../book/SpreadPaper/Slot"
import { PhotoBar, type PhotoBarToggle } from "../../frame/PhotoBar/PhotoBar"
import { groundOf, Picture } from "../../ui/Picture/Picture"
import "./EndpaperPhoto.css"

/** A photo laid across an endpaper, as the sheet draws it (rd-prod-w5 KC4): its file, its words, its shape and the
 *  sheet's one crop. `focus` is the point `object-fit: cover` keeps (none: the middle). */
export interface EndpaperPhotoData {
  id: string
  src: string
  alt: string
  ratio: number
  crop: Crop
  focus?: { x: number; y: number }
}

/** What the endpaper's selection reads of the Endpaper screen's photo state (the kit's `useEndpaperPhoto`, the
 *  product's store): whether it is selected, its crop and the bar's toggle, and what each gesture does. */
export interface EndpaperPhotoState {
  selected: boolean
  crop: Crop
  /** The bar's toggle on (`Replace`), or none. */
  on: PhotoBarToggle | null
  setOn: (on: PhotoBarToggle | null) => void
  letGo: () => void
  zoom: (value: number) => void
  /** The photo moves under the pointer (already kept inside the sheet). */
  move: (next: Crop) => void
  rotate: () => void
  remove: () => void
}

/** A drag crops after 4 px (spec rd-cover 4.3, rd-book 4.3). */
const DRAG_PX = 4

const MIDDLE = { x: 0.5, y: 0.5 }

const pct = (f: number) => `${(f * 100).toFixed(3)}%`

/** A quarter turn: the image sized as its place turned (the crop's box is a size container), so it covers it again. */
function turned(turn: number): CSSProperties | undefined {
  const q = turn % 4
  if (q === 0) return undefined
  const rotate = `${String(q * 90)}deg`
  if (q === 2) return { rotate }
  return { width: "100cqh", height: "100cqw", left: "50%", top: "50%", translate: "-50% -50%", rotate }
}

export interface EndpaperImageViewProps {
  photo: EndpaperPhotoData
  /** The ground while the picture is on its way (the photo's tone); none: the table's. */
  tone?: string
  /** The caller's picture of the photo, drawn in place of the own image in the crop's box (turned with it); it
   *  keeps the focus point itself. */
  picture?: ReactNode
}

/** The photo across an endpaper (Studio kit.css `.k-endphoto`, kit.js `endpaperEl`; hand-off rd-cover 4.5, 4.6):
 *  the whole sheet (or cell), `object-fit: cover` around its focus point; the sheet's crop zooms, moves and turns it
 *  under the sheet. It lies under the fold, which its sheet draws after it. While its picture is on its way the
 *  photo's tone shows (Designer Spec rd-demo-book-1 3): on the crop's box, which the clamped crop keeps over the
 *  whole sheet, so the Endpapers screen's sheet and the Whole book's cell (rd-book's) both take it. Everything it
 *  reads is a prop (rd-prod-w5 KC4). */
export function EndpaperImageView({ photo, tone, picture }: EndpaperImageViewProps) {
  const { crop } = photo
  const focus = photo.focus ?? MIDDLE
  return (
    <span
      className="pk-endphoto"
      style={{
        ...groundOf(tone),
        transform: `translate(${pct(crop.x)}, ${pct(crop.y)}) scale(${String(crop.zoom / 100)})`,
      }}
    >
      {picture === undefined ? (
        <Picture
          src={photo.src}
          alt=""
          draggable={false}
          decoding="async"
          style={{ objectPosition: `${String(focus.x * 100)}% ${String(focus.y * 100)}%`, ...turned(crop.turn) }}
        />
      ) : (
        <span className="pk-endphoto-picture" style={turned(crop.turn)}>
          {picture}
        </span>
      )}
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
 *  photo inside the sheet. Stands beside the sheet's paper, which clips. Everything it reads is a prop (KC4). */
export function EndpaperSelectionView({ photo }: { photo: EndpaperPhotoState }) {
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
