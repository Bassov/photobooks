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
  type PhotoBarProps,
  type PhotoBarToggle,
} from '../../kitFrame'
import { cancelReplace, replaceIn, useReplace } from '../state/replace'
import { pickFrame } from '../state/view'
import { useStepPerPress } from '../frame/useStepPerPress'
import { pickBoxes } from './arrange'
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

/** A fresh history key for the bar's Zoom. */
function nextKey(): string {
  return `photo-bar:${crypto.randomUUID()}`
}

/** The product's paper in the kit's paper box on the table. */
const PAPER = '.po-spread .pk-spread'

/** Where the bar stands in `table`: the picked frame's level box on the paper, the bar under the spread
 *  (`.pk-spreadbar`) kept clear; null while the paper has no width yet. */
function measure(
  table: HTMLElement,
  paper: Element,
  bar: HTMLElement,
  frame: { x: number; y: number; w: number; h: number },
  rotation: number,
): Place | null {
  const p = rectOf(paper)
  if (p.width <= 0) return null
  const [avoid] = Array.from(table.querySelectorAll('.pk-spreadbar'), rectOf)
  return placePhotoBar(
    levelBox(frame, p, rotation),
    rectOf(table),
    { width: bar.offsetWidth, height: bar.offsetHeight },
    avoid ?? null,
  )
}

type BarActions = Omit<PhotoBarProps, 'place' | 'style'>

/**
 * The bar placed by the kit's `placePhotoBar` (hidden until it is): again when the frame, its turn or the camera
 * moves, and on a resize of the table, the paper or the bar. The paper is drawn a frame after the spread opens (its
 * box measured first): the bar waits for it.
 */
function PlacedBar({
  table,
  x,
  y,
  w,
  h,
  rotation,
  follow,
  onPress,
  actions,
}: {
  table: HTMLElement
  x: number
  y: number
  w: number
  h: number
  rotation: number
  follow: string
  /** A press or a key on the bar (before the bar sees it). */
  onPress: () => void
  actions: BarActions
}) {
  const [el, setEl] = useState<HTMLDivElement | null>(null)
  useStepPerPress(el, onPress)
  const [pos, setPos] = useState<Place | null>(null)
  useLayoutEffect(() => {
    if (el === null) return
    let ro: ResizeObserver | undefined
    let wait = 0
    const watch = () => {
      const paper = table.querySelector(PAPER)
      if (paper === null) {
        wait = requestAnimationFrame(watch)
        return
      }
      const place = () => {
        setPos(measure(table, paper, el, { x, y, w, h }, rotation))
      }
      ro = new ResizeObserver(place)
      ro.observe(table)
      ro.observe(el)
      ro.observe(paper)
      place()
    }
    watch()
    return () => {
      cancelAnimationFrame(wait)
      ro?.disconnect()
    }
  }, [el, table, x, y, w, h, rotation, follow])

  return createPortal(
    <PhotoBar
      ref={setEl}
      {...actions}
      place={pos?.place ?? 'lower'}
      style={
        pos === null ? { visibility: 'hidden' } : { left: pos.x, top: pos.y }
      }
    />,
    table,
  )
}

/**
 * The picked photo's bar (Spec rd-prod-w2 §9 P12, A3–A5): the kit's `PhotoBar` in the table, beside the spread's
 * bar and over the camera (its size is the screen's). Zoom sets the photo's crop zoom; Rotate turns it a quarter,
 * Remove takes it out of its frame (one named step each); Caption opens the kit's field (`CaptionHost`); Replace
 * aims `state/replace` at the frame, the next chosen photo goes in. Esc in the bar switches Caption or Replace off,
 * else lets the photo go.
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
  const snapshot = useSyncExternalStore(
    (listener) => subscribeSpread(spreadId, listener),
    () => getSpreadPaintSnapshot(spreadId),
  )
  const replace = useReplace().on
  const zoom = useSyncExternalStore(subscribeBookStore, () =>
    photoZoom({ spreadId, frameId }),
  )
  // the Zoom's history key, new at each press or key on the bar: one drag, one key, one step
  const step = useRef(nextKey())
  const fresh = () => {
    step.current = nextKey()
  }
  const resolved = snapshot?.resolved
  const item = resolved?.items.find((i) => i.frameId === frameId)
  const box =
    resolved &&
    pickBoxes(
      resolved.items,
      resolved.spreadWidthMm,
      resolved.spreadHeightMm,
    ).find((b) => b.frameId === frameId)
  if (item === undefined || box === undefined) return null

  const target: PhotoTarget = { spreadId, frameId }
  const replacing =
    replace?.spreadId === spreadId && replace.frameId === frameId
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

  return (
    <PlacedBar
      table={table}
      x={box.x}
      y={box.y}
      w={box.w}
      h={box.h}
      rotation={item.rotation}
      follow={follow}
      onPress={fresh}
      actions={{
        zoom,
        onZoomChange: (next) => {
          zoomPhoto(target, next, step.current)
        },
        on,
        onOnChange: turn,
        onLetGo: () => {
          pickFrame(null)
        },
        onRotate: () => {
          rotatePhoto(target)
        },
        onRemove: () => {
          turn(null)
          removePhoto(target)
          pickFrame(null)
        },
      }}
    />
  )
}
