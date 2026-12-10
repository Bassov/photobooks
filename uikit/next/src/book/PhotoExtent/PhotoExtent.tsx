import { type CSSProperties, useEffect, useState } from "react"
import type { Frame } from "../demo/layouts"
import { type Extent, extentOf, type PannedPhoto } from "../PhotoInFrame/PhotoInFrame"
import type { Crop } from "../SpreadPaper/SpreadPaper"
import "./PhotoExtent.css"

const pct = (f: number) => `${(f * 100).toFixed(4)}%`

/** Each file's width over its height, once read: a later Crop of the same photo draws its extent at once. */
const RATIOS = new Map<string, number>()

/** The file's width over its height (the photo model does not keep it), read from the browser's copy of the file
 *  the paper draws; `null` until it is read or with no file. */
export function usePhotoRatio(src: string | null): number | null {
  const [read, setRead] = useState<{ src: string; ratio: number } | null>(null)
  useEffect(() => {
    if (src === null || RATIOS.has(src)) return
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
  }, [src])
  if (src === null) return null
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
}

/** The photo's whole extent in Crop (Designer spec rd-design-3 3.1; hand-off rd-design-3 4.1): the photo drawn whole
 *  at 30 % everywhere but its own box (a hole, so the frame's photo shows at full strength over or under it), and a
 *  1 px ink line round the extent. It takes no press. */
export function PhotoExtent({ frame, photo, crop, contain, aspect }: PhotoExtentProps) {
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
        <img className="pk-extent-photo" src={photo.src} alt="" draggable={false} style={paleLook(e, crop, aspect)} />
      </div>
      <div className="pk-extent-line" style={extentPlace(e)} />
    </div>
  )
}
