import { type CSSProperties, type PointerEvent, type ReactNode, useEffect, useState, useSyncExternalStore } from "react"
import { stateOf, subscribe } from "../../core/arrival"
import { type Extent, extentOf, type PannedPhoto, type PhotoCorner } from "../PhotoInFrame/PhotoInFrame"
import type { Crop } from "../SpreadPaper/Slot"
import type { Frame } from "../types"
import "./PhotoExtent.css"

const pct = (f: number) => `${(f * 100).toFixed(4)}%`

/** Each file's width over its height, once read: a later Crop of the same photo draws its extent at once. */
const RATIOS = new Map<string, number>()

/** The file's width over its height (the photo model does not keep it), read from the browser's copy of the file
 *  the paper draws; `null` until it is read, with no file, or while the paper's picture of it is not there (on its
 *  way, held or failed: the extent appears with the picture, Designer hand-off rd-demo-book-1 4.2). */
export function usePhotoRatio(src: string | null): number | null {
  const [read, setRead] = useState<{ src: string; ratio: number } | null>(null)
  const there = useSyncExternalStore(subscribe, () => src !== null && stateOf(src) === "there")
  useEffect(() => {
    if (src === null || !there || RATIOS.has(src)) return
    let live = true
    const img = new Image()
    img.onload = () => {
      if (img.naturalWidth === 0 || img.naturalHeight === 0) return
      RATIOS.set(src, img.naturalWidth / img.naturalHeight)
      if (live) setRead({ src, ratio: img.naturalWidth / img.naturalHeight })
    }
    img.src = src
    return () => {
      live = false
    }
  }, [src, there])
  if (src === null || !there) return null
  return RATIOS.get(src) ?? (read?.src === src ? read.ratio : null)
}

/** The extent's box in its photo box (left, top, width, height in % of it), turned `turn`: the line and the
 *  extent's press box stand on it. */
export const extentPlace = (e: Extent): CSSProperties => ({
  left: pct(0.5 + e.cx - e.w / 2),
  top: pct(0.5 + e.cy - e.h / 2),
  width: pct(e.w),
  height: pct(e.h),
  ...(e.turn ? { rotate: `${String(e.turn)}deg` } : {}),
})

const FLIP: Readonly<Record<string, string>> = { "10": "-1 1", "01": "1 -1", "11": "-1 -1" }

/** The pale photo's own drawing: the box before its quarter turns (an odd turn stands it `h × w` about the same
 *  middle), turned, flipped and adjusted as `SpreadPaper`'s `cropLook` draws the photo in the frame. */
function paleLook(e: Extent, crop: Crop, aspect: number): CSSProperties {
  const t = ((crop.turn % 4) + 4) % 4
  const [w, h] = t % 2 === 1 ? [e.h / aspect, e.w * aspect] : [e.w, e.h]
  const flip = FLIP[`${crop.flipH ? "1" : "0"}${crop.flipV ? "1" : "0"}`]
  const a = crop.adjust
  const filter =
    a && (a.Brightness !== 0 || a.Contrast !== 0 || a.Saturation !== 0)
      ? `brightness(${String(1 + a.Brightness / 100)}) contrast(${String(1 + a.Contrast / 100)}) saturate(${String(1 + a.Saturation / 100)})`
      : undefined
  const turn = t * 90 + e.turn
  return {
    left: pct(0.5 + e.cx - w / 2),
    top: pct(0.5 + e.cy - h / 2),
    width: pct(w),
    height: pct(h),
    ...(turn ? { rotate: `${String(turn)}deg` } : {}),
    ...(flip ? { scale: flip } : {}),
    ...(filter ? { filter } : {}),
  }
}

const CORNERS: readonly PhotoCorner[] = ["nw", "ne", "se", "sw"]
/** A corner's hit reaches 7.5 screen px out of the extent and as far in, or a quarter of a side under 30 px. */
const REACH = 7.5
const px = (n: number) => `calc(${String(n)} * var(--pk-px, 1px))`

/** Where a corner's hit stands in the extent's box and where its circle stands in the hit. */
function cornerLook(c: PhotoCorner, inX: number, inY: number): { hit: CSSProperties; dot: CSSProperties } {
  const [east, south] = [c === "ne" || c === "se", c === "se" || c === "sw"]
  return {
    hit: {
      [east ? "right" : "left"]: px(-REACH),
      [south ? "bottom" : "top"]: px(-REACH),
      width: px(REACH + inX),
      height: px(REACH + inY),
    },
    dot: { left: px(east ? inX : REACH), top: px(south ? inY : REACH) },
  }
}

export interface ExtentCornersProps {
  /** The extent's sides on the screen, px: a side under 30 px keeps its hits a quarter of it inside. */
  sides: { w: number; h: number }
  /** A corner pressed (its hit's `pointerdown`). */
  onPress: (corner: PhotoCorner, e: PointerEvent<HTMLDivElement>) => void
}

/** The extent's four corners (Designer spec rd-design-3 3.1, 3.2): 9 × 9 round handles on its corners, each in a
 *  15 × 15 screen px hit. Put in a box of the extent's own place (`extentPlace`), last over the frame. */
export function ExtentCorners({ sides, onPress }: ExtentCornersProps) {
  const inX = Math.min(REACH, sides.w / 4)
  const inY = Math.min(REACH, sides.h / 4)
  return CORNERS.map((c) => {
    const look = cornerLook(c, inX, inY)
    return (
      <div
        key={c}
        className="pk-extent-hit"
        data-photo-corner={c}
        style={look.hit}
        onPointerDown={(e) => {
          onPress(c, e)
        }}
      >
        <div className="pk-extent-corner" style={look.dot} />
      </div>
    )
  })
}

export interface PhotoExtentProps {
  /** The photo box it stands in (the frame's, or a styled frame's `.pk-slot-in` box), in its parent's fractions. */
  frame: Frame
  /** The file the frame draws (`paperSrc`), its width over its height and its own focus. */
  photo: PannedPhoto & { src: string }
  crop: Crop
  /** Shown whole in its frame (Design's `Fit`). */
  contain: boolean
  /** The photo box's width over its height, on the screen. */
  aspect: number
  /** The pale photo's picture, drawn in place of the part's own `img` (rd-prod-w2 §3 K5): it stands in the same
   *  placed box (`.pk-extent-photo`) and should fill it. None: the part draws `photo.src` itself. */
  picture?: ReactNode
}

/** The photo's whole extent in Crop (Designer spec rd-design-3 3.1; hand-off rd-design-3 4.1): the photo drawn whole
 *  at 30 % everywhere but its own box (a hole, so the frame's photo shows at full strength over or under it), and a
 *  1 px ink line round the extent. It takes no press. */
export function PhotoExtent({ frame, photo, crop, contain, aspect, picture }: PhotoExtentProps) {
  const e = extentOf(crop, aspect, photo, contain)
  const box: CSSProperties = {
    left: pct(frame.x),
    top: pct(frame.y),
    width: pct(frame.w),
    height: pct(frame.h),
  }
  return (
    <div className="pk-extent" style={box}>
      <div className="pk-extent-pale">
        {picture === undefined ? (
          <img className="pk-extent-photo" src={photo.src} alt="" draggable={false} style={paleLook(e, crop, aspect)} />
        ) : (
          <div className="pk-extent-photo" style={paleLook(e, crop, aspect)}>
            {picture}
          </div>
        )}
      </div>
      <div className="pk-extent-line" style={extentPlace(e)} />
    </div>
  )
}
