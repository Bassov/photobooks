import { type CSSProperties, type ReactNode, useCallback, useState } from "react"
import type { StyleLook } from "../../book/demo/paper"
import { extentPlace, PhotoExtent, usePhotoRatio } from "../../book/PhotoExtent/PhotoExtent"
import { extentOf } from "../../book/PhotoInFrame/PhotoInFrame"
import { paperSrc } from "../../book/SpreadPaper/paperSrc"
import { Slot } from "../../book/SpreadPaper/SpreadPaper"
import { useTableCamera } from "../../frame/Table/Table"
// the parts' sheets in the order the surface took them before `Layers` (rd-prod-w3 KD2: the built sheet unchanged)
import "../SnapLabel/SnapLabel.css"
import "../GapMeasure/GapMeasure.css"
import "../Handles/Handles.css"
import "../GroupBox/GroupBox.css"
import "../Marquee/Marquee.css"
import "../TextFrame/TextFrame.css"
import "../FrameOutline/FrameOutline.css"
import "../CarriedCopy/CarriedCopy.css"
import "../NewFrame/NewFrame.css"
import "../GridUnder/GridUnder.css"
import "../GuideLine/GuideLine.css"
import "../LockMark/LockMark.css"
import "../MasterItem/MasterItem.css"
import "../SnapLine/SnapLine.css"
import { DESIGN_SIZE, Layers, openEdges, Turned } from "./Layers"
import { place } from "../demo/place"
import type { Frame } from "../../book/demo/layouts"
import type { HandleMode, Selection } from "../demo/selection"
import type { SnapState } from "../demo/snap"
import type { DesignFrame, DesignGuide, DesignSpread } from "../demo/spreads"
import { type Angles, angleOf, type DesignView, type PhotoLooks, type Styles, type TurnPointer } from "../demo/state"
import type { FrameStyle } from "../demo/styles"
import { TextFrame, TextOver } from "../TextFrame/TextFrame"
import type { Typing } from "../demo/typing"
import { CarriedCopy } from "../CarriedCopy/CarriedCopy"
import { GridUnder } from "../GridUnder/GridUnder"
import { MasterItem } from "../MasterItem/MasterItem"
import { cropOf } from "../demo/crop"
import type { CropState } from "../demo/useCrop"
import { CropBox } from "./CropBox"

/* The sample's Design surface (rd-prod-w3 §3 KD2): the sample spread's paper and slots over `Layers`. The table,
   its press readers and the stage's size live in their own files; their old names stay here for the callers. */
export { DESIGN_SIZE } from "./Layers"
export {
  DesignTable,
  type DesignTableProps,
  pressedFrame,
  pressedGuide,
  pressedHandle,
  sizeOnly,
  type TableTurn,
} from "./DesignTable"

/** Room the Fit keeps clear (Studio kit.js `place`, `BAR_ZONE`): at 1440 × 900 the spread is 1056 × 396 at
 *  42, 223 of the window, the mock-up's place. */
export const DESIGN_INSETS = { top: 20, right: 42, bottom: 94, left: 42 } as const
/** The same room with the rulers on (Studio kit.css `.k-area.has-rulers`, kit.js `place`): the spread is centred in
 *  the table less the 22 px rulers, then set a pixel over so the two guides fall on even pixels; at 1440 × 900 it is
 *  1056 × 396 at 54, 233 of the window (Designer spec rd-design 3, 6 D2). The zoom stays 86 %. */
export const RULER_INSETS = { top: 40, right: 30, bottom: 94, left: 54 } as const

export interface DesignSurfaceProps {
  spread: DesignSpread
  /** The bar's view switches that are on: `grid` shows the grid under the photographs. */
  view: ReadonlySet<DesignView>
  /** The spread's frames as they stand now (moved by the arrows); the spread's own when not given. */
  frames?: readonly DesignFrame[]
  /** The selected frames' ids. */
  selected?: Selection
  /** The frame under the pointer. */
  hover?: string | null
  /** The pointer came onto a frame (its id) or left it (null). */
  onHover?: (id: string | null) => void
  /** The snap lines a moved or sized frame's edges hold to (D4, D5), the frame's line left open on those edges,
   *  and the equal gaps a moved frame holds to (D5). */
  snap?: SnapState | null
  /** The spread's guides as they stand now (D2); drawn with the `guides` switch on. */
  guides?: readonly DesignGuide[]
  /** The handle set held by a sizing drag (D4, addendum rd-masters-1 4.1); the box's own set when null. */
  handles?: HandleMode | null
  /** The locked frames (D6): their lock while selected or under the pointer, no handles. */
  locked?: ReadonlySet<string>
  /** The turned frames' angles (D6): photo, line, handles and lock turn about the frame's middle. */
  angles?: Angles
  /** Pictures of the pointer beside a frame's corner, a still (D23): each 11 px out of the corner's handle. */
  pointers?: readonly TurnPointer[]
  /** A frame being drawn with the Frame tool (D7): its box and the snap lines its edges stand on. */
  drawn?: { box: Frame; id: string } | null
  /** Copies carried with Alt (D7): drawn in the 2 px line; the frames they copy show no line or handles meanwhile. */
  carried?: readonly DesignFrame[] | null
  /** The marquee being drawn (D8): its box over everything; the group's box waits until it is let go. */
  marquee?: Frame | null
  /** The text frame typed in (D16): the caret in it, its 2 px line and handles (addendum rd-design-2 1.1), its box
   *  the text's (`cursor: text`, 2 px out over the line). */
  typing?: Typing | null
  /** The photos' crops and the frame in crop (D20): its 2 px line, no handles, its photo moved by `CropBox`. */
  crop?: CropState | null
  /** A layout stepped to by key (D19): the frames, their photos and lines move to their new places in 240 ms. */
  moving?: boolean
  /** The Photo and Caption sections' marks on the page (rd-design 4.7): a photo shown whole (`Fit`) and the caption
   *  printed under its frame, in the book's type. */
  looks?: PhotoLooks | null
  /** Each frame's style (the Inspector's Frame section, rd-design 4.10): a photo or empty frame with one is drawn
   *  with its look, as Arrange, the whole book and Preview draw it. */
  styles?: Styles | null
}

/** The look a frame is drawn with, as the book's paper takes it (`madeSpreadOf`): any style but None, or None with
 *  numbers typed by hand. */
function lookOf(style: FrameStyle | undefined): FrameStyle | undefined {
  if (!style) return undefined
  const { mat, line, corners } = style.look
  return style.key !== "none" || mat || line || corners ? style : undefined
}

const NONE: ReadonlySet<string> = new Set()
const UPRIGHT: Angles = {}
const NO_POINTERS: readonly TurnPointer[] = []
/** The whole of a turned box: what stands in it is placed on it as on the frame. */
const WHOLE: Frame = { x: 0, y: 0, w: 1, h: 1 }

/** A paper mm in the stage's px (SpreadPaper.css `--pk-mm`: 100cqw / 560). */
const MM = DESIGN_SIZE.w / 560

/** A frame's photo box (Designer spec rd-design-3 3.1): a styled frame's is `.pk-slot-in`'s, inside its mat and line
 *  (SpreadPaper.css: `mat · mm + lw`, the line never under 1 screen px); its inset as fractions of the frame and its
 *  width over its height. */
function photoBoxOf(f: Frame, look: StyleLook | undefined, zoom: number) {
  const [w, h] = [f.w * DESIGN_SIZE.w, f.h * DESIGN_SIZE.h]
  const i = look ? look.mat * MM + (look.line > 0 ? Math.max(1 / zoom, look.line * MM) : 0) : 0
  return { x: i / w, y: i / h, aspect: (w - 2 * i) / (h - 2 * i) }
}

/** A box less an inset (fractions of the box) on each side. */
const inside = (box: Frame, inset: { x: number; y: number }): Frame => ({
  x: box.x + inset.x * box.w,
  y: box.y + inset.y * box.h,
  w: box.w * (1 - 2 * inset.x),
  h: box.h * (1 - 2 * inset.y),
})

/** A caption's place, as `SpreadPaper` prints it: its first letter under the frame's left edge, a little under it. */
function captionAt(f: Frame): CSSProperties {
  const under = place({ ...f, y: f.y + f.h })
  return { left: under.left, top: `calc(${String(under.top)} + 0.65cqw)` }
}

/** A spread of the sample in Design (Studio kit.css `.k-cv.is-fine`, `.k-area .st-paper`, `.k-cv .pb-slot.is-empty`):
 *  the sample's paper (its frames' `Slot`s and `TextFrame`s, the captions, the fold), its grid and master items, its
 *  crop's pale photo and press box and its carried copies, on `Layers`. */
export function DesignSurface({
  spread,
  view,
  frames = spread.frames,
  selected = [],
  hover = null,
  onHover,
  snap = null,
  guides = spread.guides,
  handles = null,
  locked = NONE,
  angles = UPRIGHT,
  pointers = NO_POINTERS,
  drawn = null,
  carried = null,
  marquee = null,
  typing = null,
  crop = null,
  moving = false,
  looks = null,
  styles = null,
}: DesignSurfaceProps) {
  const cam = useTableCamera()
  const zoom = cam?.zoom ?? 1
  const screen = (f: Frame) => ({ w: f.w * DESIGN_SIZE.w * zoom, h: f.h * DESIGN_SIZE.h * zoom })
  const cropped = crop?.cropping ? frames.find((f) => f.id === crop.cropping) : undefined
  // the photo's whole extent in crop (rd-design-3 3.1): its file, its photo box and where the crop puts it
  const pale = cropped?.kind === "photo" && cropped.photo && !cropped.photo.missing ? cropped.photo : undefined
  const paleSrc = pale ? paperSrc(pale.src) : null
  const ratio = usePhotoRatio(paleSrc)
  const extent =
    crop && cropped && pale && paleSrc && ratio !== null
      ? (() => {
          const at = photoBoxOf(cropped, lookOf(styles?.[cropped.id])?.look, zoom)
          const photo = { src: paleSrc, ratio, focus: pale.focus }
          const c = cropOf(crop.crops, cropped.id)
          const contain = looks?.fits[cropped.id] === "fit"
          const e = extentOf(c, at.aspect, photo, contain)
          return { at, photo, crop: c, contain, place: extentPlace(e), size: { w: e.w, h: e.h } }
        })()
      : undefined
  // the text frames whose text is left out (TextFrame measures them): their `+` on the layers, over the line
  const [overs, setOvers] = useState<ReadonlySet<string>>(NONE)
  const setOver = useCallback((id: string, on: boolean) => {
    setOvers((s) => {
      if (s.has(id) === on) return s
      const next = new Set(s)
      if (on) next.add(id)
      else next.delete(id)
      return next
    })
  }, [])
  const lines = snap?.lines ?? []
  const paper = (
    <>
      {frames.map((f): ReactNode => {
        if (f.kind === "text")
          return (
            <Turned key={f.id} frame={f} id={f.id} angle={angleOf(angles, f.id)}>
              {(box) => (
                <TextFrame
                  frame={box}
                  lines={f.lines}
                  textStyle={f.textStyle}
                  of={f}
                  caret={typing?.id === f.id ? typing.caret : null}
                  from={typing?.id === f.id ? typing.from : undefined}
                  onOver={(on) => {
                    setOver(f.id, on)
                  }}
                />
              )}
            </Turned>
          )
        const style = lookOf(styles?.[f.id])
        return (
          <Turned key={f.id} frame={f} id={f.id} angle={angleOf(angles, f.id)}>
            {(box) => (
              <Slot
                frame={box}
                photo={f.photo ?? null}
                crop={crop?.crops[f.id]}
                fit={looks?.fits[f.id] === "fit" ? "contain" : "cover"}
                look={style?.look}
                styleKey={style && style.key !== "none" && style.key !== "custom" ? style.key : undefined}
                styledId={style ? f.id : undefined}
              />
            )}
          </Turned>
        )
      })}
      {frames.map((f) =>
        f.kind === "photo" && f.photo && looks?.captions[f.id] ? (
          // as the book prints it (`SpreadPaper`'s `.pk-caption`): under the photo's left edge
          <p key={`caption-${f.id}`} className="pk-caption" data-frame={f.id} style={captionAt(f)}>
            {looks.captions[f.id]}
          </p>
        ) : null,
      )}
      <div className="pk-spread-gutter" />
    </>
  )
  const inCrop =
    crop && cropped
      ? {
          id: cropped.id,
          pale: extent ? (
            <Turned frame={cropped} id={cropped.id} angle={angleOf(angles, cropped.id)}>
              {(box) => (
                <PhotoExtent
                  frame={inside(box, extent.at)}
                  photo={extent.photo}
                  crop={extent.crop}
                  contain={extent.contain}
                  aspect={extent.at.aspect}
                />
              )}
            </Turned>
          ) : null,
          box: (
            <Turned frame={cropped} id={cropped.id} angle={angleOf(angles, cropped.id)}>
              {(box) => (
                <CropBox
                  frame={box}
                  crop={cropOf(crop.crops, cropped.id)}
                  screen={screen(cropped)}
                  angle={angleOf(angles, cropped.id)}
                  extent={
                    extent
                      ? {
                          box: inside(WHOLE, extent.at),
                          place: extent.place,
                          size: extent.size,
                          photo: extent.photo,
                          contain: extent.contain,
                        }
                      : undefined
                  }
                  onMove={(change) => {
                    crop.move(cropped.id, change)
                  }}
                />
              )}
            </Turned>
          ),
        }
      : null
  return (
    <Layers
      paper={paper}
      pages={spread.pages}
      view={view}
      frames={frames}
      angles={angles}
      selected={selected}
      hover={hover}
      onHover={onHover}
      snap={snap}
      guides={guides}
      handles={handles}
      locked={locked}
      pointers={pointers}
      drawn={drawn}
      marquee={marquee}
      moving={moving}
      under={view.has("grid") ? <GridUnder grid={spread.grid} /> : null}
      masters={spread.items.map((item) => (
        <MasterItem key={item.id} item={item} />
      ))}
      typed={typing?.id ?? null}
      typing={(handled) =>
        frames.map((f) =>
          f.kind === "text" && overs.has(f.id) ? (
            <Turned key={f.id} frame={f} id={f.id} angle={angleOf(angles, f.id)}>
              {(box) => <TextOver frame={box} mark={handled?.id === f.id && handled.mode === "line" ? "handle" : "rest"} />}
            </Turned>
          ) : null,
        )
      }
      crop={inCrop}
      carried={
        carried && carried.length > 0
          ? carried.map((f) => (
              <CarriedCopy
                key={f.id}
                frame={f}
                paper={f.kind === "text" ? null : <Slot frame={WHOLE} photo={f.photo ?? null} />}
                angle={angleOf(angles, sourceOf(f.id))}
                open={openEdges(lines, f.id)}
              />
            ))
          : null
      }
    />
  )
}

/** The frame a carried copy was taken from (`useDrag`'s ids: `<id>-copy-<n>`). */
const sourceOf = (copyId: string) => copyId.replace(/-copy-\d+$/, "")
