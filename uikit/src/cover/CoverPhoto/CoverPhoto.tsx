import { type KeyboardEvent, type PointerEvent, useEffect, useRef, useState } from "react"
import { clampCrop } from "../../book/PhotoInFrame/PhotoInFrame"
import type { Crop } from "../../book/SpreadPaper/SpreadPaper"
import { PhotoBar } from "../../frame/PhotoBar/PhotoBar"
import type { Cover } from "../demo/cover"
import { lightOn } from "../demo/tone"
import type { CoverPhotoState } from "./useCoverPhoto"
import "./CoverPhoto.css"

/** A drag crops after 4 px (Designer spec rd-cover 4.3, rd-book 4.3). */
const DRAG_PX = 4

interface Drag {
  id: number
  x: number
  y: number
  from: Crop
  /** The photo's place (the front, the plate, the part above the band): a move is in its fractions. */
  box: DOMRect
  moved: boolean
}

/** The ring on the front is the pair of lines (ink outside, `--on-ink` inside) where the front's edge is a dark cloth:
 *  *Cloth with a photo* on a dark colour, a missing photo too (rd-cover-2 4.10.1); the bar then has its edge. */
export const lightRing = (cover: Cover) => cover.design === "B" && lightOn(cover.colour)

/** The photo's place in the front face: the box the crop's moves are fractions of. */
function placeOf(face: Element | null): DOMRect | null {
  const img = face?.querySelector(".pk-cover img")
  const place = img?.closest(".pk-cover-crop")?.parentElement ?? img?.parentElement
  return place ? place.getBoundingClientRect() : null
}

/** The cover's photo selected on the Cover screen (Designer spec rd-cover 3 `CoverPhoto`; rd-cover-2 3; Studio kit.css
 *  `.k-coversel`, `.k-coversel.is-light`, `.k-coverset .pbar`, screens `11d`, `11j`): 2 px ink around the whole front,
 *  no handles, and the frame's `PhotoBar` without `Caption`, centred on the front 12 px under its top. Stands beside
 *  the front face (`CoverPhotoSlot`). At rest it is the keyboard's way in (`Cover photo`, after the title) and a
 *  click on the front outside its title selects. Selected: a drag moves the photo in its place; a click without a
 *  move on the title lets it go and starts the title's typing. */
export function CoverPhoto({ cover, photo }: { cover: Cover; photo: CoverPhotoState }) {
  const layer = useRef<HTMLDivElement>(null)
  const drag = useRef<Drag | null>(null)
  const [moving, setMoving] = useState(false)
  const light = lightRing(cover)
  const { can, selected, select } = photo

  // a click on the front outside a text place selects the photo
  useEffect(() => {
    const face = layer.current?.parentElement
    if (!face || !can || selected) return
    const onClick = (e: MouseEvent) => {
      if (e.target instanceof Element && e.target.closest(".pk-covertext")) return
      select()
    }
    face.addEventListener("click", onClick)
    return () => face.removeEventListener("click", onClick)
  }, [can, selected, select])

  const onKey = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.key !== "Enter" && e.key !== " ") return
    e.preventDefault()
    select()
  }

  const down = (e: PointerEvent<HTMLDivElement>) => {
    const box = placeOf(layer.current?.parentElement ?? null)
    if (e.button !== 0 || !box) return
    e.currentTarget.setPointerCapture(e.pointerId)
    drag.current = { id: e.pointerId, x: e.clientX, y: e.clientY, from: photo.crop, box, moved: false }
  }
  const move = (e: PointerEvent<HTMLDivElement>) => {
    const d = drag.current
    if (!d || d.id !== e.pointerId || photo.missing) return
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
    if (d.moved) {
      setMoving(false)
      photo.moved(d.from)
      return
    }
    if (e.type !== "pointerup") return
    // a click on the title: the photo goes, the title is typed
    const title = document
      .elementsFromPoint(e.clientX, e.clientY)
      .find((el) => el instanceof HTMLElement && el.closest(".pk-covertext"))
      ?.closest<HTMLElement>(".pk-covertext")
    if (!title) return
    photo.letGo()
    title.click()
  }

  if (!can) return null
  return (
    <div ref={layer} className="pk-coverphoto" data-tone={light ? "light" : undefined}>
      <div className="pk-coverphoto-key" role="button" tabIndex={0} aria-label="Cover photo" onKeyDown={onKey} />
      {selected ? (
        <>
          <div
            className="pk-coverphoto-ring"
            data-moving={moving ? "" : undefined}
            data-missing={photo.missing ? "" : undefined}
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
            missing={photo.missing}
            caption={false}
            edge={light}
            place="upper"
            style={{ left: "50%", top: 12, translate: "-50% 0" }}
          />
        </>
      ) : null}
    </div>
  )
}
