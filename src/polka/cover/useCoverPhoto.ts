import { useEffect, useRef, useState } from 'react'
import { COVER_CROP, type Book, type Frame } from '../../core'
import {
  dispatchBookOp,
  getBookStoreSnapshot,
  undoBook,
} from '../../editor/bookStore'
import { panCrop } from '../../editor/cropMath'
import { editorKeysOff } from '../../editor/editorKeysGate'
import { turnedCrop } from '../../editor/photoRotate'
import {
  cancelReplace,
  getReplace,
  replaceIn,
  useReplace,
} from '../editor/state/replace'
import { say } from '../editor/state/toasts'
import type { Cover } from '../kitCover'
import type { PhotoBarToggle } from '../kitFrame'
import { kitRange, trimOf } from './coverModel'

/** The engine's crop of the cover's photo. */
export type CoverCrop = NonNullable<Frame['crop']>

/** The kit's toast after Remove (`useCoverPhoto`'s `REMOVED`). */
export const REMOVED = 'Photo removed from the cover'
const REMOVED_KEY = 'cover-photo-removed'

/** A box in px the photo's place is drawn at. */
interface PlacePx {
  width: number
  height: number
}

/** A key typed in a field (the title, the spine) is the field's. */
const isField = (t: EventTarget | null) =>
  t instanceof Element &&
  t.closest('input, textarea, select, [contenteditable]') !== null

/** A new gesture's key: its `setCoverCrop` ops are one `Crop photo` step. */
const gestureKey = () => crypto.randomUUID()

/** A crop's zoom, destructured (T3 reads a dotted zoom as the interface's size). */
function zoomOf({ zoom }: CoverCrop): number {
  return zoom
}

/** The cover's photo as `CoverPhotoHost` reads it. */
export interface CoverPhoto {
  /** There is a photo (or its missing file) to select: not *Type only*, not a bare front. */
  can: boolean
  selected: boolean
  missing: boolean
  /** The crop's zoom in % (the bar's slider). */
  percent: number
  /** The bar's toggle on (`Replace`), or none. */
  on: PhotoBarToggle | null
  setOn: (on: PhotoBarToggle | null) => void
  select: () => void
  letGo: () => void
  zoomTo: (percent: number) => void
  /** A drag starts: the crop it moves from. */
  press: () => CoverCrop
  /** The photo dragged `dx`, `dy` px from `from` over its place drawn at `place`. */
  drag: (from: CoverCrop, dx: number, dy: number, place: PlacePx) => void
  /** The drag ended: the next one is a new step. */
  release: () => void
  rotate: () => void
  remove: () => void
  /** How many times Remove ran: the focus then lands on the empty front's key, not the page. */
  removed: number
}

/**
 * The cover's photo on the Cover screen (Designer Spec rd-prod-w5 §5 P34d; the kit's `useCoverPhoto`): selected by a
 * click on the front, let go by Esc or a press on the back, the spine or the table. A drag, the zoom and Rotate are
 * `setCoverCrop` (a drag or a zoom run one `Crop photo` step); Replace takes a tray tile (`state/replace`); Remove
 * (or Del) leaves the front bare with the kit's toast `Photo removed from the cover` `Undo`, the focus on the front.
 * A missing file can be selected: Replace and Remove only. The selection is the screen's, so an undo keeps it.
 */
export function useCoverPhoto(book: Book, cover: Cover): CoverPhoto {
  const [selected, setSelected] = useState(false)
  const replacing = 'cover' in (useReplace().on ?? {})
  const run = useRef<string | null>(null)
  const [removed, setRemoved] = useState(0)
  const can = cover.design !== 'C' && cover.photoState !== 'none'
  const shown = selected && can
  const missing = cover.photoState === 'missing'
  const { crop = COVER_CROP } = book.cover.front
  const trim = trimOf(book)
  const ratio = cover.photo.ratio

  const setCrop = (next: CoverCrop, gesture: string) => {
    dispatchBookOp({
      type: 'setCoverCrop',
      crop: kitRange(trim, next, ratio),
      gesture,
    })
  }
  const setOn = (on: PhotoBarToggle | null) => {
    run.current = null
    if (on === 'replace') replaceIn({ cover: true })
    else if (replacing) cancelReplace()
  }
  const letGo = () => {
    setOn(null)
    setSelected(false)
  }
  const remove = () => {
    // the store's book at the press: a photo already gone is not removed again
    if (getBookStoreSnapshot().book.cover.front.assetId === undefined) return
    dispatchBookOp({ type: 'removeCoverPhoto' })
    letGo()
    setRemoved((n) => n + 1)
    say({ key: REMOVED_KEY, text: REMOVED, undo: undoBook })
  }

  // Replace on the cover ends with the screen
  useEffect(
    () => () => {
      if ('cover' in (getReplace().on ?? {})) cancelReplace()
    },
    [],
  )

  // Esc (the bar answers its own): Replace off, else let go; Del removes the selected photo
  useEffect(() => {
    if (!shown) return
    const onKey = (e: KeyboardEvent) => {
      if (e.defaultPrevented || editorKeysOff()) return
      if (e.key === 'Escape') {
        e.preventDefault()
        if (replacing) setOn(null)
        else letGo()
      } else if (
        (e.key === 'Delete' || e.key === 'Backspace') &&
        !isField(e.target)
      ) {
        e.preventDefault()
        remove()
      }
    }
    // a press on the back, the spine or the table lets it go; the front, its bar and the Cover bar keep it
    const onDown = (e: PointerEvent) => {
      const t = e.target
      if (!(t instanceof Element) || !t.closest('.pk-coverset-table')) return
      if (t.closest('.pk-coverset-face[data-face="front"]')) return
      letGo()
    }
    window.addEventListener('keydown', onKey)
    window.addEventListener('pointerdown', onDown, true)
    return () => {
      window.removeEventListener('keydown', onKey)
      window.removeEventListener('pointerdown', onDown, true)
    }
  })

  return {
    can,
    selected: shown,
    missing,
    percent: zoomOf(crop) * 100,
    on: replacing ? 'replace' : null,
    setOn,
    select: () => {
      if (can) setSelected(true)
    },
    letGo,
    zoomTo: (percent) => {
      run.current ??= gestureKey()
      const zoom = percent / 100
      setCrop({ ...crop, zoom }, run.current)
    },
    press: () => {
      run.current = gestureKey()
      return crop
    },
    drag: (from, dx, dy, place) => {
      run.current ??= gestureKey()
      setCrop(panCrop(trim, from, ratio, place, dx, dy), run.current)
    },
    release: () => {
      run.current = null
    },
    rotate: () => {
      run.current = null
      dispatchBookOp({
        type: 'setCoverCrop',
        crop: turnedCrop(trim, crop, ratio, 'fill', 1),
        turn: true,
      })
    },
    remove,
    removed,
  }
}
