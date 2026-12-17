import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  useSyncExternalStore,
} from 'react'
import { tryCacheKeyFromAsset } from '../../assets/cacheKey'
import { COVER_CROP, clampCrop, type Book } from '../../core'
import {
  dispatchBookOp,
  getBookStoreSnapshot,
  undoBook,
} from '../../editor/bookStore'
import { panCrop } from '../../editor/cropMath'
import { turnedCrop } from '../../editor/photoRotate'
import {
  getProblemRevisionSnapshot,
  missingAssetChecker,
} from '../../editor/relink/hatch'
import { subscribeRelink } from '../../editor/relink/statusStore'
import { useCachedCoverUrl } from '../../editor/useCachedCoverUrl'
import { end, getCarry, subscribeCarry } from '../editor/state/carry'
import { say } from '../editor/state/toasts'
import type { PhotoBarToggle } from '../kitFrame'
import {
  sheetRect,
  shownPaper,
  type EndpaperSide,
  type PaperCrop,
} from './endpaperModel'
import { ratioOf } from './coverModel'

/** The kit's toast after Remove (`ENDPAPER_REMOVED`). */
export const ENDPAPER_REMOVED = 'Photo removed from the endpaper'
const REMOVED_KEY = 'endpaper-photo-removed'

/** The sheet on the table: an Endpaper screen's one place for a carried photo (the kit's C10). */
export const SHEET = '.pk-endsheet-paper'

/** A box in px the photo's place is drawn at. */
interface PlacePx {
  width: number
  height: number
}

/** A key typed in a field is the field's. */
function isField(t: EventTarget | null): boolean {
  return (
    t instanceof Element &&
    t.closest('input, textarea, select, [contenteditable]') !== null
  )
}

/** A new gesture's key: its `setEndpaperCrop` ops are one `Crop photo` step. */
function gestureKey(): string {
  return crypto.randomUUID()
}

/** A crop's zoom, destructured (T3 reads a dotted zoom as the interface's size). */
function zoomOf({ zoom }: PaperCrop): number {
  return zoom
}

/** The endpaper's photo as the screen reads it. */
export interface EndpaperPhoto {
  /** There is a photo (or its missing file) on the sheet. */
  can: boolean
  selected: boolean
  missing: boolean
  /** The picture's address once read. */
  src: string | undefined
  /** The crop's zoom in % (the bar's slider). */
  percent: number
  /** The bar's toggle on (`Replace`), or none. */
  on: PhotoBarToggle | null
  setOn: (on: PhotoBarToggle | null) => void
  select: () => void
  letGo: () => void
  zoomTo: (percent: number) => void
  /** A drag starts: the crop it moves from. */
  press: () => PaperCrop
  /** The photo dragged `dx`, `dy` px from `from` over the sheet drawn at `place`. */
  drag: (from: PaperCrop, dx: number, dy: number, place: PlacePx) => void
  /** The drag ended: the next one is a new step. */
  release: () => void
  rotate: () => void
  remove: () => void
  /** How many times Remove ran: the focus then lands on the plain sheet. */
  removed: number
}

/** The picture of the photo on the sheet: the sharpest cached image of its file, and whether it is found missing. */
function usePaperPicture(
  book: Book,
  assetId: string | undefined,
): { src: string | undefined; missing: boolean } {
  const revision = useSyncExternalStore(
    subscribeRelink,
    getProblemRevisionSnapshot,
    getProblemRevisionSnapshot,
  )
  const asset = assetId === undefined ? undefined : book.assets[assetId]
  const src = useCachedCoverUrl(
    asset === undefined ? undefined : tryCacheKeyFromAsset(asset),
  )
  return {
    src,
    missing: assetId !== undefined && missingAssetChecker(revision)(assetId),
  }
}

/**
 * The endpaper's photo on an Endpaper screen (Designer Spec rd-prod-w5 §7 P36a; the kit's `useEndpaperPhoto`): a
 * click on the sheet selects it; Esc or a press on the table off the sheet lets it go. A drag, the zoom and Rotate
 * are `setEndpaperCrop` against the whole sheet (a drag or a zoom run one `Crop photo` step); Remove (or Del) gives
 * the plain sheet back (`setEndpaperPhoto` with no id) with the kit's toast `Photo removed from the endpaper` `Undo`.
 * `Replace` is the bar's toggle only: `state/replace.ts` has no endpaper target yet, a drop lays another photo.
 */
export function useEndpaperPhoto(
  book: Book,
  side: EndpaperSide,
): EndpaperPhoto {
  const [selected, setSelected] = useState(false)
  const [on, setOnState] = useState<PhotoBarToggle | null>(null)
  const run = useRef<string | null>(null)
  const [removed, setRemoved] = useState(0)
  const { assetId, crop = COVER_CROP } = shownPaper(book, side)
  const picture = usePaperPicture(book, assetId)
  const can = assetId !== undefined
  const shown = selected && can
  const sheet = sheetRect(book)
  const ratio = ratioOf(book, assetId)

  const setCrop = (next: PaperCrop, gesture: string) => {
    dispatchBookOp({
      type: 'setEndpaperCrop',
      side,
      crop: clampCrop(sheet, next, ratio),
      gesture,
    })
  }
  const setOn = (next: PhotoBarToggle | null) => {
    run.current = null
    setOnState(next)
  }
  const letGo = () => {
    setOn(null)
    setSelected(false)
  }
  const remove = () => {
    // the store's book at the press: a photo already gone is not removed again
    const now = getBookStoreSnapshot().book
    if (shownPaper(now, side).assetId === undefined) return
    dispatchBookOp({ type: 'setEndpaperPhoto', side, assetId: undefined })
    letGo()
    setRemoved((n) => n + 1)
    say({ key: REMOVED_KEY, text: ENDPAPER_REMOVED, undo: undoBook })
  }

  // Esc (the bar answers its own): Replace off, else let go; Del removes; a press on the table off the sheet lets go
  useEffect(() => {
    if (!shown) return
    const onKey = (e: KeyboardEvent) => {
      if (e.defaultPrevented) return
      if (e.key === 'Escape') {
        e.preventDefault()
        if (on) setOn(null)
        else letGo()
      } else if (
        (e.key === 'Delete' || e.key === 'Backspace') &&
        !isField(e.target)
      ) {
        e.preventDefault()
        remove()
      }
    }
    const onDown = (e: PointerEvent) => {
      const t = e.target
      if (!(t instanceof Element) || !t.closest('.pk-endtable')) return
      if (t.closest('.pk-endsheet')) return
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
    missing: picture.missing,
    src: picture.src,
    percent: zoomOf(crop) * 100,
    on,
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
      setCrop(panCrop(sheet, from, ratio, place, dx, dy), run.current)
    },
    release: () => {
      run.current = null
    },
    rotate: () => {
      run.current = null
      dispatchBookOp({
        type: 'setEndpaperCrop',
        side,
        crop: turnedCrop(sheet, crop, ratio, 'fill', 1),
        turn: true,
      })
    },
    remove,
    removed,
  }
}

/** The carried photos the sheet under the point would take: none off the sheet. */
export function dropAt(x: number, y: number): readonly string[] | null {
  const { what } = getCarry()
  if (what?.kind !== 'photos') return null
  const over = document.elementFromPoint(x, y)?.closest(SHEET)
  return over ? what.assetIds : null
}

/** The sheet lit as the carry's target, or not. */
function light(on: boolean) {
  for (const el of document.querySelectorAll(SHEET)) {
    el.toggleAttribute('data-target', on)
  }
}

/**
 * The sheet as a drop place of `state/carry` (spec §7 P36a; the kit's C10): a tray photo carried over it lights it
 * (`data-target`, the kit's yellow outline); released there it lies across the sheet (`setEndpaperPhoto`, one step;
 * on both sides while `same` is on) and the carry ends at once, so P13's `CarryLayer` puts its hand away. Read in
 * the window's capture phase from a layout effect: ahead of the layer's own release.
 */
export function useEndpaperDrop(side: EndpaperSide): void {
  useLayoutEffect(() => {
    const move = (e: PointerEvent) => {
      light(dropAt(e.clientX, e.clientY) !== null)
    }
    const up = (e: PointerEvent) => {
      const ids = dropAt(e.clientX, e.clientY)
      light(false)
      if (ids === null) return
      const [assetId] = ids
      if (assetId !== undefined)
        dispatchBookOp({ type: 'setEndpaperPhoto', side, assetId })
      end()
    }
    // the carry's end (a drop, Esc, the tray's release) puts the light out; its other changes keep it
    const off = subscribeCarry(() => {
      if (getCarry().what === null) light(false)
    })
    window.addEventListener('pointermove', move, true)
    window.addEventListener('pointerup', up, true)
    return () => {
      off()
      light(false)
      window.removeEventListener('pointermove', move, true)
      window.removeEventListener('pointerup', up, true)
    }
  }, [side])
}

/** The bar's switch `Same on back endpaper`: `setEndpapersSame`, one undo step. */
export function setSame(same: boolean): void {
  dispatchBookOp({ type: 'setEndpapersSame', same })
}
