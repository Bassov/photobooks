import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  useSyncExternalStore,
  type CSSProperties,
  type MouseEvent,
  type PointerEvent,
} from 'react'
import { flushSync } from 'react-dom'
import { COVER_CROP, type ResolvedItem } from '../../../core'
import {
  dispatchBookOp,
  getAssetAspectSnapshot,
  getBookStoreSnapshot,
  getSpreadPaintSnapshot,
  subscribeSpread,
} from '../../../editor/bookStore'
import {
  getProblemRevisionSnapshot,
  missingAssetChecker,
} from '../../../editor/relink/hatch'
import { subscribeRelink } from '../../../editor/relink/statusStore'
import {
  resolveSpreadPreviewUrl,
  subscribeAssetIds,
  thumbSnapshotFor,
  tierDisplayKeyFor,
  tierNumberFromKey,
} from '../../../editor/spreadPreviewKeys'
import { getThumbUrl, subscribeThumb } from '../../../editor/thumbCache'
import {
  getTierDisplaySnapshot,
  subscribeTierDisplay,
} from '../../../editor/tierDisplay'
import { PaperPhoto } from '../paper/PaperPhoto'
import { setPhotoMoving } from '../state/photoMoving'
import { photoZoom } from './photoActions'
import type { PaperState } from '../paper/usePaper'
import {
  alongFrame,
  dragged,
  extentOf,
  extentPlace,
  sameCrop,
  sized,
  wheelZoom,
  zoomed,
  type CropFrame,
  type EngineCrop,
  type PhotoCorner,
  type PhotoExtent,
} from './cropModel'

/** The step every crop gesture of Arrange is named. */
const CROP_STEP = 'Crop photo'

/** The pale photo past the frame (the kit's `.pk-extent-photo`). */
const PALE = 0.3

/** A corner's hit reaches 7.5 screen px out of the extent and as far in, or a quarter of a side under 30 px. */
const REACH = 7.5
/** `n` screen px (the kit's `PhotoExtent`): Design's stage sets `--pk-px` to one screen px at the camera's zoom
 *  (M307); elsewhere a layout px. */
function screenPx(n: number): string {
  return `calc(${String(n)} * var(--po-crop-px))`
}
function pct(f: number): string {
  return `${String(f * 100)}%`
}

/** How far a corner's hit reaches in along a side `side` layout px long: 7.5 screen px, or a quarter of the side. */
function reachIn(side: number): string {
  return `calc(min(${screenPx(REACH)}, ${String(side / 4)}px))`
}

/** The kit's `ExtentCorners` look: where a corner's hit stands in the extent's box, where its circle stands in it.
 *  `inX`, `inY`: the hit's reach in (CSS lengths, `reachIn`). */
function cornerLook(
  c: PhotoCorner,
  inX: string,
  inY: string,
): { hit: CSSProperties; dot: CSSProperties } {
  const east = c.endsWith('e')
  const south = c.startsWith('s')
  const out = screenPx(-REACH)
  return {
    hit: {
      [east ? 'right' : 'left']: out,
      [south ? 'bottom' : 'top']: out,
      width: `calc(${screenPx(REACH)} + ${inX})`,
      height: `calc(${screenPx(REACH)} + ${inY})`,
    },
    dot: {
      left: east ? inX : screenPx(REACH),
      top: south ? inY : screenPx(REACH),
    },
  }
}

interface Box {
  x: number
  y: number
  w: number
  h: number
}

/** The corners of a frame's box (fractions) turned `angle` degrees about its middle on a paper `aspect` wide per
 *  unit high: top left, bottom left, bottom right, top right. Level: the box's own. */
type Point = [number, number]
function corners(
  f: Box,
  angle: number,
  aspect: number,
): [Point, Point, Point, Point] {
  if (angle === 0) {
    return [
      [f.x, f.y],
      [f.x, f.y + f.h],
      [f.x + f.w, f.y + f.h],
      [f.x + f.w, f.y],
    ]
  }
  // in units of the paper's height, where a turn keeps its shape
  const a = (angle * Math.PI) / 180
  const [cos, sin] = [Math.cos(a), Math.sin(a)]
  const [cx, cy] = [(f.x + f.w / 2) * aspect, f.y + f.h / 2]
  const [hw, hh] = [(f.w * aspect) / 2, f.h / 2]
  const at = (u: number, v: number): Point => [
    (cx + u * cos - v * sin) / aspect,
    cy + u * sin + v * cos,
  ]
  return [at(-hw, -hh), at(-hw, hh), at(hw, hh), at(hw, -hh)]
}

/** The kit's `.pk-extent-pale` hole: everything but the frame's box (fractions of the paper's box), turned with it. */
function hole(f: Box, angle: number, aspect: number): string {
  const [tl, bl, br, tr] = corners(f, angle, aspect)
  const points = [tl, bl, br, tr, tl].map(([x, y]) => `${pct(x)} ${pct(y)}`)
  const far = '99999px'
  return `polygon(evenodd, -${far} -${far}, ${far} -${far}, ${far} ${far}, -${far} ${far}, -${far} -${far}, ${points.join(', ')})`
}

/** Each gesture is its own step: a fresh coalesce key. */
function nextKey(): string {
  return `crop-photo:${crypto.randomUUID()}`
}

/** The frame a gesture starts from, read from the book at its press; none without a photo. */
function cropFrame(spreadId: string, frameId: string): CropFrame | null {
  const frame = getBookStoreSnapshot()
    .book.spreads.find((s) => s.id === spreadId)
    ?.frames.find((f) => f.id === frameId)
  if (frame?.assetId === undefined) return null
  return {
    rect: frame.rect,
    crop: frame.crop ?? COVER_CROP,
    aspect: getAssetAspectSnapshot(frame.assetId),
    fit: frame.fit,
  }
}

/**
 * The paper's picture of one photo (`usePaper`'s address: the tier shown, else the thumb), with no hold of its
 * own: the paper under it holds the spread's tiers.
 */
function usePicture(
  snapshot: Paint,
  assetId: string,
): Pick<PaperState, 'previewUrlFor' | 'tierFor' | 'isMissingAsset'> {
  const ids = [assetId]
  const tierKey = useSyncExternalStore(subscribeTierDisplay, () =>
    tierDisplayKeyFor([assetId], getTierDisplaySnapshot().urls),
  )
  const thumbKey = useSyncExternalStore(
    (listener) => subscribeAssetIds(ids, subscribeThumb, listener),
    () => thumbSnapshotFor([assetId], getThumbUrl),
  )
  const revision = useSyncExternalStore(
    subscribeRelink,
    getProblemRevisionSnapshot,
  )
  return {
    previewUrlFor: (id) =>
      resolveSpreadPreviewUrl(
        id,
        tierKey,
        thumbKey,
        snapshot.previewUrlFor(id),
      ),
    tierFor: (id) => tierNumberFromKey(tierKey, id),
    isMissingAsset: missingAssetChecker(revision),
  }
}

interface Gesture {
  id: number
  x: number
  y: number
  from: CropFrame
  key: string
  /** Screen px per book mm at the press. */
  scale: number
  corner: PhotoCorner | null
  moved: boolean
}

/** The paper's box (this layer's) width in layout px, kept on a resize. */
function useWidth(el: HTMLElement | null): number {
  const [width, setWidth] = useState(0)
  useLayoutEffect(() => {
    if (el === null) return
    const measure = () => {
      setWidth(el.clientWidth)
    }
    measure()
    const ro = new ResizeObserver(measure)
    ro.observe(el)
    return () => {
      ro.disconnect()
    }
  }, [el])
  return width
}

/**
 * The picked photo in its frame (Spec rd-prod-w2 §9 P14; the kit's `PhotoInFrame` + `PhotoExtent` look, drawn
 * here: their closure reaches the kit's sample, so `kitBook.ts` cannot open them). A 2 px ink ring on the frame;
 * the photo's whole extent pale past the frame (`PaperPhoto` at 30 %: the paper's own picture and box), its 1 px
 * line and four corners. A drag moves the photo, a corner sizes it, a wheel over the frame zooms it: each press to
 * release (each run of wheel turns between presses) one step `Crop photo`. No file (missing): the ring alone.
 * While the table's hand is held the presses are the camera's.
 */
export function CropHost({
  spreadId,
  frameId,
  hand,
}: {
  spreadId: string
  /** The picked frame; none picked: nothing drawn. */
  frameId: string | null
  hand: boolean
}) {
  const snapshot = useSyncExternalStore(
    (listener) => subscribeSpread(spreadId, listener),
    () => getSpreadPaintSnapshot(spreadId),
  )
  if (snapshot === undefined) return null
  const item = snapshot.resolved.items.find((i) => i.frameId === frameId)
  if (item?.assetId === undefined) return null
  return (
    <Picked
      spreadId={spreadId}
      item={item}
      assetId={item.assetId}
      snapshot={snapshot}
      hand={hand}
    />
  )
}

type Paint = NonNullable<ReturnType<typeof getSpreadPaintSnapshot>>

function Picked({
  spreadId,
  item,
  assetId,
  snapshot,
  hand,
}: {
  spreadId: string
  item: ResolvedItem
  assetId: string
  snapshot: Paint
  hand: boolean
}) {
  const { frameId } = item
  const { resolved } = snapshot
  const spreadMm = {
    width: resolved.spreadWidthMm,
    height: resolved.spreadHeightMm,
  }
  const [layer, setLayer] = useState<HTMLDivElement | null>(null)
  const [ring, setRing] = useState<HTMLDivElement | null>(null)
  const gesture = useRef<Gesture | null>(null)
  const wheelKey = useRef<string | null>(null)
  const [moving, setMoving] = useState(false)
  const width = useWidth(layer)
  const picture = usePicture(snapshot, assetId)
  const missing = picture.isMissingAsset(assetId)
  const shown = !missing && picture.previewUrlFor(assetId) !== undefined

  // the table's status line says so while the gesture moves the photo (M314); let go or unpicked: it leaves
  useEffect(() => {
    if (!moving) return
    setPhotoMoving(true)
    return () => {
      setPhotoMoving(false)
    }
  }, [moving])

  const frame = {
    x: item.rectMm.x / spreadMm.width,
    y: item.rectMm.y / spreadMm.height,
    w: item.rectMm.width / spreadMm.width,
    h: item.rectMm.height / spreadMm.height,
  }
  const extent: PhotoExtent | null = shown ? extentOf(item) : null
  const rotation = item.rotation
  const spot: CSSProperties = {
    left: pct(frame.x),
    top: pct(frame.y),
    width: pct(frame.w),
    height: pct(frame.h),
    ...(rotation === 0 ? {} : { rotate: `${String(rotation)}deg` }),
  }

  /** Screen px per book mm now (the camera's zoom on the paper's box). */
  const screenScale = () =>
    (layer?.getBoundingClientRect().width ?? 0) / spreadMm.width

  /** A screen point inside the frame (along its own axes) of its ring `el`. */
  const inFrame = (el: Element, x: number, y: number): boolean => {
    const r = el.getBoundingClientRect()
    const { dx, dy } = alongFrame(
      x - (r.left + r.width / 2),
      y - (r.top + r.height / 2),
      rotation,
    )
    const s = screenScale()
    return (
      Math.abs(dx) <= (item.rectMm.width * s) / 2 &&
      Math.abs(dy) <= (item.rectMm.height * s) / 2
    )
  }

  const commit = (crop: EngineCrop, now: EngineCrop, key: string) => {
    if (sameCrop(crop, now)) return
    dispatchBookOp({ type: 'setCrop', spreadId, frameId, crop }, key, CROP_STEP)
  }

  // a wheel over the frame zooms the photo (Ctrl / ⌘ + wheel stays the camera's); past the frame it is the page's
  useEffect(() => {
    const el = ring
    if (el === null || missing) return
    const wheel = (e: WheelEvent) => {
      if (e.ctrlKey || e.metaKey || !inFrame(el, e.clientX, e.clientY)) return
      e.preventDefault()
      e.stopPropagation()
      const from = cropFrame(spreadId, frameId)
      if (from === null) return
      const percent = wheelZoom(photoZoom({ spreadId, frameId }), e.deltaY)
      wheelKey.current ??= nextKey()
      commit(zoomed(from, percent), from.crop, wheelKey.current)
    }
    el.addEventListener('wheel', wheel, { passive: false })
    return () => {
      el.removeEventListener('wheel', wheel)
    }
  })

  const start = (
    e: PointerEvent<HTMLDivElement>,
    corner: PhotoCorner | null,
  ) => {
    // a photo on its way moves too (the kit's rd-demo-book-1 3); its extent comes with its picture
    if (e.button !== 0 || hand || missing) return
    const from = cropFrame(spreadId, frameId)
    if (from === null) return
    if (corner !== null) e.stopPropagation()
    e.currentTarget.setPointerCapture(e.pointerId)
    wheelKey.current = null
    gesture.current = {
      id: e.pointerId,
      x: e.clientX,
      y: e.clientY,
      from,
      key: nextKey(),
      scale: screenScale(),
      corner,
      moved: false,
    }
  }
  const move = (e: PointerEvent<HTMLDivElement>) => {
    const g = gesture.current
    if (g?.id !== e.pointerId || g.scale <= 0) return
    if (!g.moved && e.clientX === g.x && e.clientY === g.y) return
    g.moved = true
    setMoving(true)
    const { dx, dy } = alongFrame(e.clientX - g.x, e.clientY - g.y, rotation)
    const crop =
      g.corner === null
        ? dragged(
            g.from,
            {
              width: g.from.rect.width * g.scale,
              height: g.from.rect.height * g.scale,
            },
            dx,
            dy,
          )
        : sized(
            g.from,
            g.corner,
            { x: dx / g.scale, y: dy / g.scale },
            e.altKey,
          )
    const now = cropFrame(spreadId, frameId)
    if (now !== null) commit(crop, now.crop, g.key)
  }
  const end = (e: PointerEvent<HTMLDivElement>) => {
    if (gesture.current?.id !== e.pointerId) return
    gesture.current = null
    // the line starts fading in the let go's own frame (M325): not a render and an effect later
    flushSync(() => {
      setPhotoMoving(false)
    })
    setMoving(false)
  }
  // a click on the pale photo past the frame is the ring's: it never reaches the paper (the photo stays picked)
  const click = (e: MouseEvent<HTMLDivElement>) => {
    if (!inFrame(e.currentTarget, e.clientX, e.clientY)) e.stopPropagation()
  }

  const paper: PaperState = {
    ...picture,
    resolved,
    pxPerMm: width / spreadMm.width,
    side: undefined,
    pages: '',
  }
  // the extent with its sides in layout px (its corners' reach)
  const sides =
    extent === null
      ? null
      : {
          extent,
          w: extent.w * item.rectMm.width * paper.pxPerMm,
          h: extent.h * item.rectMm.height * paper.pxPerMm,
        }

  return (
    <div ref={setLayer} className="po-crop" data-frame-id={frameId}>
      {extent !== null && width > 0 ? (
        <>
          <div
            className="po-crop-pale"
            style={{
              clipPath: hole(frame, rotation, spreadMm.width / spreadMm.height),
            }}
          >
            <PaperPhoto paper={paper} frameId={frameId} opacity={PALE} />
          </div>
          <div className="po-crop-extent" style={spot}>
            <div className="po-crop-line" style={extentPlace(extent)} />
          </div>
        </>
      ) : null}
      <div
        ref={setRing}
        className="po-crop-ring"
        role="img"
        aria-label="Photo, selected"
        data-moving={moving ? '' : undefined}
        data-missing={missing ? '' : undefined}
        style={spot}
        onPointerDown={(e) => {
          start(e, null)
        }}
        onPointerMove={move}
        onPointerUp={end}
        onPointerCancel={end}
        onClick={click}
      >
        {sides === null ? null : (
          <div className="po-crop-at" style={extentPlace(sides.extent)}>
            {(['nw', 'ne', 'se', 'sw'] as const).map((c) => {
              const look = cornerLook(c, reachIn(sides.w), reachIn(sides.h))
              return (
                <div
                  key={c}
                  className="po-crop-hit"
                  data-photo-corner={c}
                  style={look.hit}
                  onPointerDown={(e) => {
                    start(e, c)
                  }}
                >
                  <div className="po-crop-corner" style={look.dot} />
                </div>
              )
            })}
          </div>
        )}
      </div>
    </div>
  )
}
