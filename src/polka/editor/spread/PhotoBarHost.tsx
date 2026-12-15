import { useLayoutEffect, useRef, useState, useSyncExternalStore } from 'react'
import { createPortal } from 'react-dom'
import {
  getSpreadPaintSnapshot,
  subscribeBookStore,
  subscribeSpread,
} from '../../../editor/bookStore'
import {
  levelBox,
  PhotoBar,
  placePhotoBar,
  type PhotoBarPlace,
  type PhotoBarToggle,
} from '../../kitFrame'
import { cancelReplace, replaceIn, useReplace } from '../state/replace'
import { pickFrame } from '../state/view'
import { pickBoxes, type PickBox } from './arrange'
import {
  photoZoom,
  removePhoto,
  rotatePhoto,
  zoomPhoto,
  type PhotoTarget,
} from './photoActions'

interface Place {
  x: number
  y: number
  place: PhotoBarPlace
}

const rectOf = (el: Element) => el.getBoundingClientRect()

/** The product's paper in the kit's paper box on the table. */
const PAPER = '.po-spread .pk-spread'

/** Where the bar stands in `table`: the picked frame's level box on the paper (`.pk-spread`), the bar under the
 *  spread (`.pk-spreadbar`) kept clear; null while the paper is not drawn. */
function measure(
  table: HTMLElement,
  paper: Element,
  bar: HTMLElement,
  frame: { x: number; y: number; w: number; h: number },
  rotation: number,
): Place | null {
  const p = rectOf(paper)
  if (p.width <= 0) return null
  const avoid = table.querySelector('.pk-spreadbar')
  return placePhotoBar(
    levelBox(frame, p, rotation),
    rectOf(table),
    { width: bar.offsetWidth, height: bar.offsetHeight },
    avoid === null ? null : rectOf(avoid),
  )
}

const same = (a: Place | null, b: Place | null) =>
  a === b ||
  (a !== null &&
    b !== null &&
    a.x === b.x &&
    a.y === b.y &&
    a.place === b.place)

/**
 * The picked photo's bar (Spec rd-prod-w2 §9 P12, A3–A5): the kit's `PhotoBar` in the table, beside the spread's
 * bar and over the camera (its size is the screen's), placed by the kit's `placePhotoBar`. Zoom sets the photo's
 * crop zoom; Rotate turns it a quarter, Remove takes it out of its frame (one named step each); Caption opens the
 * kit's field (`CaptionHost`); Replace aims `state/replace` at the frame, the next chosen photo goes in. Esc in the
 * bar switches Caption or Replace off, else lets the photo go.
 */
export function PhotoBarHost({
  spreadId,
  frameId,
  table,
  caption,
  onCaption,
  follow,
}: {
  spreadId: string
  frameId: string
  /** The table (`.pk-table`): the bar's box. */
  table: HTMLElement
  caption: boolean
  onCaption: (on: boolean) => void
  /** The spread's camera transform: the bar is placed again when it moves. */
  follow: string
}) {
  const bar = useRef<HTMLDivElement>(null)
  const [pos, setPos] = useState<Place | null>(null)
  const snapshot = useSyncExternalStore(
    (listener) => subscribeSpread(spreadId, listener),
    () => getSpreadPaintSnapshot(spreadId),
  )
  const replace = useReplace().on
  const zoom = useSyncExternalStore(subscribeBookStore, () =>
    photoZoom({ spreadId, frameId }),
  )
  const item = snapshot?.resolved.items.find((i) => i.frameId === frameId)
  const box =
    snapshot === undefined
      ? undefined
      : pickBoxes(
          snapshot.resolved.items,
          snapshot.resolved.spreadWidthMm,
          snapshot.resolved.spreadHeightMm,
        ).find((b) => b.frameId === frameId)
  const rotation = item?.rotation ?? 0

  // placed again when the frame, its turn or the camera moves, and on a resize of the table, the paper or the bar;
  // the frame's box by value: a new snapshot of the same box places nothing again
  const frame = box === undefined ? null : JSON.stringify(box)
  useLayoutEffect(() => {
    const el = bar.current
    if (el === null || frame === null) return
    const fractions = JSON.parse(frame) as PickBox
    let paper: Element | null = null
    const place = () => {
      if (paper === null) return
      const next = measure(table, paper, el, fractions, rotation)
      setPos((now) => (same(now, next) ? now : next))
    }
    const ro = new ResizeObserver(place)
    ro.observe(table)
    ro.observe(el)
    // the paper is drawn a frame after the spread opens (its box measured first): wait for it
    let wait = 0
    const watch = () => {
      paper = table.querySelector(PAPER)
      if (paper === null) {
        wait = requestAnimationFrame(watch)
        return
      }
      ro.observe(paper)
      place()
    }
    watch()
    return () => {
      cancelAnimationFrame(wait)
      ro.disconnect()
    }
  }, [table, frame, rotation, follow])

  if (box === undefined) return null
  const target: PhotoTarget = { spreadId, frameId }
  const replacing =
    replace !== null &&
    replace.spreadId === spreadId &&
    replace.frameId === frameId
  const on: PhotoBarToggle | null = replacing
    ? 'replace'
    : caption
      ? 'caption'
      : null

  const turn = (next: PhotoBarToggle | null) => {
    if (next === 'replace') {
      onCaption(false)
      replaceIn(target)
      return
    }
    cancelReplace()
    onCaption(next === 'caption')
  }

  return createPortal(
    <PhotoBar
      ref={bar}
      zoom={zoom}
      onZoomChange={(next) => {
        zoomPhoto(target, next)
      }}
      on={on}
      onOnChange={turn}
      onLetGo={() => {
        pickFrame(null)
      }}
      onRotate={() => {
        rotatePhoto(target)
      }}
      onRemove={() => {
        turn(null)
        removePhoto(target)
        pickFrame(null)
      }}
      place={pos?.place ?? 'lower'}
      style={
        pos === null ? { visibility: 'hidden' } : { left: pos.x, top: pos.y }
      }
    />,
    table,
  )
}
