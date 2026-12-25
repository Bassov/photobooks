import {
  useEffect,
  useRef,
  useState,
  type KeyboardEvent,
  type PointerEvent,
} from 'react'
import { lightOn } from '../../core'
import type { Cover } from '../kitCover'
import { useStepPerPress } from '../editor/frame/useStepPerPress'
import { PhotoBar } from '../kitFrame'
import './coverPhoto.css'
import type { CoverCrop, CoverPhoto } from './useCoverPhoto'

/** A drag crops after 4 px (Designer spec rd-cover 4.3, rd-book 4.3). */
const DRAG_PX = 4

/** The bar centred on the front, 12 px under its top (the kit's `CoverPhotoView`). */
const BAR_AT = { left: '50%', top: 12, translate: '-50% 0' } as const

interface Drag {
  id: number
  x: number
  y: number
  from: CoverCrop
  /** The photo's place: a move is in its px. */
  place: DOMRect
  moved: boolean
}

/** The ring on a dark cloth's edge is the pair of lines (rd-cover-2 4.10.1): *Cloth with a photo* on a dark colour. */
const lightRing = (cover: Cover) =>
  cover.design === 'B' && lightOn(cover.colour)

/** The photo's place in the front face: the box its moves are fractions of (the kit's `placeOf`). */
function placeOf(face: Element | null): DOMRect | null {
  const img = face?.querySelector('.pk-cover :is(img, .pk-cover-picture)')
  const place =
    img?.closest('.pk-cover-crop')?.parentElement ?? img?.parentElement
  return place ? place.getBoundingClientRect() : null
}

/**
 * The cover's photo selected on the Cover screen (Designer Spec rd-prod-w5 §5 P34d): the kit's `CoverPhotoView`,
 * which the Cover door holds back (T6), drawn here in its classes: 2 px ink around the whole front, no handles, and
 * the frame's `PhotoBar` without `Caption`, centred on the front 12 px under its top. It stands beside the front face
 * (`CoverPhotoSlot`). At rest it is the keyboard's way in (`Cover photo`, after the title) and a click on the front
 * outside its title selects; a bare front keeps the key for the focus after Remove. Selected: a drag moves the photo;
 * a click without a move on the title lets it go and starts the title's typing.
 */
export function CoverPhotoHost({
  cover,
  photo,
}: {
  cover: Cover
  photo: CoverPhoto
}) {
  const layer = useRef<HTMLDivElement>(null)
  const drag = useRef<Drag | null>(null)
  const [moving, setMoving] = useState(false)
  const light = lightRing(cover)
  const key = useRef<HTMLDivElement>(null)
  const [bar, setBar] = useState<HTMLDivElement | null>(null)
  const { can, selected, select, removed } = photo
  // a press or a key on the bar: its Zoom starts a new step (one drag, one key, one step)
  useStepPerPress(bar, photo.release)

  // the bar's Remove is gone with the photo: the focus goes to the empty front, not the page (Y4)
  useEffect(() => {
    if (removed > 0) key.current?.focus()
  }, [removed])

  // a click on the front outside a text place selects the photo
  useEffect(() => {
    const face = layer.current?.parentElement
    if (!face || !can || selected) return
    const onClick = (e: MouseEvent) => {
      if (e.target instanceof Element && e.target.closest('.pk-covertext'))
        return
      select()
    }
    face.addEventListener('click', onClick)
    return () => {
      face.removeEventListener('click', onClick)
    }
  }, [can, selected, select])

  const onKey = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.key !== 'Enter' && e.key !== ' ') return
    e.preventDefault()
    select()
  }

  const down = (e: PointerEvent<HTMLDivElement>) => {
    const place = placeOf(layer.current?.parentElement ?? null)
    if (e.button !== 0 || !place) return
    e.currentTarget.setPointerCapture(e.pointerId)
    drag.current = {
      id: e.pointerId,
      x: e.clientX,
      y: e.clientY,
      from: photo.press(),
      place,
      moved: false,
    }
  }
  const move = (e: PointerEvent<HTMLDivElement>) => {
    const d = drag.current
    if (d?.id !== e.pointerId || photo.missing) return
    const dx = e.clientX - d.x
    const dy = e.clientY - d.y
    if (!d.moved) {
      if (Math.hypot(dx, dy) < DRAG_PX) return
      d.moved = true
      setMoving(true)
    }
    photo.drag(d.from, dx, dy, d.place)
  }
  const up = (e: PointerEvent<HTMLDivElement>) => {
    const d = drag.current
    if (d?.id !== e.pointerId) return
    drag.current = null
    photo.release()
    if (d.moved) {
      setMoving(false)
      return
    }
    if (e.type !== 'pointerup') return
    // a click on the title: the photo goes, the title is typed
    const title = document
      .elementsFromPoint(e.clientX, e.clientY)
      .find((el) => el instanceof HTMLElement && el.closest('.pk-covertext'))
      ?.closest<HTMLElement>('.pk-covertext')
    if (!title) return
    photo.letGo()
    title.click()
  }

  return (
    <div
      ref={layer}
      className="pk-coverphoto"
      data-tone={light ? 'light' : undefined}
    >
      <div
        ref={key}
        className="pk-coverphoto-key"
        role="button"
        tabIndex={can ? 0 : -1}
        aria-label="Cover photo"
        aria-disabled={can ? undefined : true}
        onKeyDown={onKey}
      />
      {selected ? (
        <>
          <div
            className="pk-coverphoto-ring"
            data-moving={moving ? '' : undefined}
            data-missing={photo.missing ? '' : undefined}
            onPointerDown={down}
            onPointerMove={move}
            onPointerUp={up}
            onPointerCancel={up}
          />
          <PhotoBar
            ref={setBar}
            zoom={photo.percent}
            onZoomChange={photo.zoomTo}
            on={photo.on}
            onOnChange={photo.setOn}
            onLetGo={photo.letGo}
            onRotate={photo.rotate}
            onRemove={photo.remove}
            missing={photo.missing}
            caption={false}
            edge={light}
            place="upper"
            style={BAR_AT}
          />
        </>
      ) : null}
    </div>
  )
}
