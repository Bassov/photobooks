import type { CSSProperties } from "react"
import { Icon } from "../../ui/Icon/Icon"
import { groundOf, Picture } from "../../ui/Picture/Picture"
import type { Frame } from "../types"

/* One frame of a spread as a view (rd-prod-w2 §3 K4): what it draws comes by props (the photo, its tone and ratio,
   the picture's address by `srcAt`), with no sample data behind it. `SpreadPaper.tsx` keeps the sample's `Slot`,
   which feeds this one. */

const pct = (f: number) => `${(f * 100).toFixed(3)}%`

/** A spread's width over its height (two 28 × 21 cm pages). */
export const SPREAD_ASPECT = 560 / 210

/** The mat's colour (`demo/paper.ts` `MAT_COLOR`). */
export const SLOT_MAT_COLOR = "#ffffff"

/** How a photo sits in its frame (hand-off 4.4): `zoom` 100–400 %; `x`, `y` how far it is moved, as fractions of
 *  the frame (at most half of what the zoom adds, so no paper shows); `turn` quarter turns clockwise. */
export interface Crop {
  zoom: number
  x: number
  y: number
  turn: number
  /** The photo's point kept in view (0–1 each); absent: the photo's own focus (Designer spec demo-behaviour 3.1). */
  focus?: { x: number; y: number }
  /** Degrees, clockwise positive, −45…45. */
  straighten?: number
  /** Mirrored in the photo's own axes. */
  flipH?: boolean
  flipV?: boolean
  /** −100…100 each. */
  adjust?: { Brightness: number; Contrast: number; Saturation: number }
}

/** The least scale at which a photo turned `deg` still covers a frame `aspect` wide over high (spec demo-behaviour
 *  3.1): `cos|a| + max(A, 1/A) · sin|a|`; 1 when level. */
export function straightenScale(deg: number, aspect: number): number {
  const a = (Math.abs(deg) * Math.PI) / 180
  return Math.cos(a) + Math.max(aspect, 1 / aspect) * Math.sin(a)
}

export const NO_CROP: Crop = { zoom: 100, x: 0, y: 0, turn: 0 }

/** The photo a frame holds. */
export interface SlotPhoto {
  src: string
  alt: string
  /** Where the photo is anchored in its frame, as fractions. */
  focus: { x: number; y: number }
  /** The file is no longer in the book's folder: the frame keeps its place with the triangle. */
  missing?: boolean | undefined
  /** The frame's colour while the picture is on its way; none: the `Picture`'s own waiting ground. */
  tone?: string | undefined
  /** The photo's width over its height, known before its file arrives (a pan, `Fit`'s ground read it). */
  ratio?: number | undefined
}

/** A frame style's three numbers in mm: the mat, the line, the corners. */
export interface SlotLook {
  mat: number
  line: number
  corners: number
}

const FLIP: Readonly<Record<string, string>> = { "10": "-1 1", "01": "1 -1", "11": "-1 -1" }

/** The crop's own drawing on the `img`: its focus, a flip, Adjust (the product's formula, src/render/frameLookCss). */
function cropLook(crop: Crop | undefined): CSSProperties {
  if (!crop) return {}
  const flip = FLIP[`${crop.flipH ? "1" : "0"}${crop.flipV ? "1" : "0"}`]
  const a = crop.adjust
  const filter =
    a && (a.Brightness !== 0 || a.Contrast !== 0 || a.Saturation !== 0)
      ? `brightness(${String(1 + a.Brightness / 100)}) contrast(${String(1 + a.Contrast / 100)}) saturate(${String(1 + a.Saturation / 100)})`
      : undefined
  return {
    ...(crop.focus ? { objectPosition: `${pct(crop.focus.x)} ${pct(crop.focus.y)}` } : {}),
    ...(flip ? { scale: flip } : {}),
    ...(filter ? { filter } : {}),
  }
}

/** The crop wrapper's transform: moved, straightened, zoomed (with straighten 0, today's string). */
function cropTransform(crop: Crop, frame: Frame): string {
  const s = crop.straighten ?? 0
  const move = `translate(${pct(crop.x)}, ${pct(crop.y)})`
  if (s === 0) return `${move} scale(${String(crop.zoom / 100)})`
  const k = straightenScale(s, (frame.w * SPREAD_ASPECT) / frame.h)
  return `${move} rotate(${String(s)}deg) scale(${String((crop.zoom / 100) * k)})`
}

export interface SlotProps {
  frame: Frame
  /** The photo in the frame; `null` leaves it empty; a photo whose file is `missing` leaves the triangle. */
  photo: SlotPhoto | null
  /** Its place in the layout (`data-slot`). */
  index?: number
  crop?: Crop
  /** The frame's style (mm of the paper): the line inside its edge, the mat inside the line, the photo inside the mat. */
  look?: SlotLook | undefined
  /** The style's key (`data-style`). */
  styleKey?: string | undefined
  /** Its turn in degrees, about its middle: photo, crop, mat, line and corners turn with it. */
  angle?: number | undefined
  /** Where Design moved or sized it (fractions of the spread); `frame` when left out. */
  box?: Frame | undefined
  /** Design's id of the styled frame (`data-styled`). */
  styledId?: string | undefined
  /** Draw the photo as a cell of the whole book: its picture loaded lazily. */
  tile?: boolean | undefined
  /** `contain` shows the whole photo inside the frame (Design's `Fit`); it covers the frame by default. */
  fit?: "cover" | "contain" | undefined
  /** The address the picture of `photo.src` is drawn from; the source as given when left out. */
  srcAt?: ((src: string) => string) | undefined
}

/** The photo turned a quarter: its box is the frame's turned, so the turned photo covers the frame again. */
function turned(frame: Frame, turn: number): CSSProperties | undefined {
  if (turn % 4 === 0) return undefined
  const rotate = `${String((turn % 4) * 90)}deg`
  if (turn % 2 === 0) return { rotate }
  const aspect = (frame.w * SPREAD_ASPECT) / frame.h
  return {
    position: "absolute",
    width: pct(1 / aspect),
    height: pct(aspect),
    left: pct((1 - 1 / aspect) / 2),
    top: pct((1 - aspect) / 2),
    rotate,
  }
}

const asGiven = (src: string) => src

/** One frame of a spread (Studio engine.js `renderSpread`'s `.pb-slot`, `slotImg`): the photo covers it from its
 *  focus point, or the frame stands empty. A crop zooms, moves and turns the photo under the frame. */
export function Slot({ frame, photo, index, crop, look, styleKey, angle, box, styledId, tile, fit, srcAt }: SlotProps) {
  const at = box ?? frame
  const kind = !photo ? "empty" : photo.missing ? "missing" : "photo"
  /* while its picture is on its way the frame is its photo's colour (Designer Spec rd-demo-book-1 3): on the frame,
     or inside the mat and the line with a style; at `Fit` the picture's own box holds it (`FitGround`). Once the
     picture is there the ground goes (SpreadPaper.css `[data-ground]`): the spread's own ground is under it again */
  const ground = photo && !photo.missing && fit !== "contain" ? groundVars(photo.tone) : undefined
  const style: CSSProperties = {
    left: pct(at.x),
    top: pct(at.y),
    width: pct(at.w),
    height: pct(at.h),
    ...(angle ? { rotate: `${String(angle)}deg` } : {}),
    ...(look ? lookVars(look) : ground),
  }
  const inner = !photo ? null : photo.missing ? (
    // the file left the folder (hand-off 4.8): the frame keeps its place and shape, the triangle in its middle, no words
    <Icon name="tri" />
  ) : (
    <SlotPicture
      photo={photo}
      frame={at}
      crop={crop}
      tile={tile === true}
      contain={fit === "contain"}
      srcAt={srcAt ?? asGiven}
    />
  )
  return (
    <div
      className={look ? "pk-slot pk-styled" : "pk-slot"}
      data-kind={kind}
      data-slot={index}
      data-look={look ? "" : undefined}
      data-line={look && look.line > 0 ? "" : undefined}
      data-style={look ? styleKey : undefined}
      data-styled={look ? styledId : undefined}
      data-fit={fit === "contain" ? "contain" : undefined}
      data-ground={ground && !look ? "" : undefined}
      style={style}
    >
      {look ? (
        <div className="pk-slot-in pk-styled-photo" data-ground={ground ? "" : undefined} style={ground}>
          {inner}
        </div>
      ) : (
        inner
      )}
    </div>
  )
}

/** A style's numbers as the Paper CSS reads them (Designer spec rd-demo-1 3). */
const lookVars = (look: SlotLook) =>
  ({
    "--pk-mat": String(look.mat),
    "--pk-line": String(look.line),
    "--pk-corners": String(look.corners),
    "--pk-mat-color": look.mat > 0 ? SLOT_MAT_COLOR : "transparent",
  }) as CSSProperties

interface SlotPictureProps {
  photo: SlotPhoto
  frame: Frame
  crop: Crop | undefined
  tile: boolean
  contain: boolean
  srcAt: (src: string) => string
}

/** A frame's ground while its picture is on its way (`groundOf`) as the `--pk-ground` a `[data-ground]` paints. */
const groundVars = (tone: string | undefined) =>
  ({ "--pk-ground": groundOf(tone).backgroundColor }) as CSSProperties

/** The photo covering its frame from its focus point (or whole inside it, `contain`); a crop zooms, moves and turns
 *  it under the frame. */
function SlotPicture({ photo, frame, crop, tile, contain, srcAt }: SlotPictureProps) {
  const ratio = photo.ratio
  const look = cropLook(crop)
  const box = turned(frame, crop?.turn ?? 0)
  const img = (
    <Picture
      src={srcAt(photo.src)}
      // a cell below the window's edge loads when it comes near it (Designer Spec rd-demo-book 2)
      loading={tile ? "lazy" : undefined}
      alt={photo.alt}
      draggable={false}
      // the photo's ratio from the data: a pan reads it before the file has arrived (Designer Spec rd-demo-book-1 3)
      data-ratio={ratio}
      style={{
        objectPosition: `${pct(photo.focus.x)} ${pct(photo.focus.y)}`,
        ...(contain ? { objectFit: "contain" } : {}),
        ...box,
        ...look,
      }}
    />
  )
  const ground =
    contain && ratio !== undefined ? (
      <FitGround
        ratio={ratio}
        aspect={(frame.w * SPREAD_ASPECT) / frame.h}
        turn={crop?.turn ?? 0}
        focus={crop?.focus ?? photo.focus}
        box={{ ...box, ...(look.scale === undefined ? {} : { scale: look.scale }) }}
        tone={photo.tone}
      />
    ) : null
  return crop ? (
    <span className="pk-slot-crop" style={{ transform: cropTransform(crop, frame) }}>
      {ground}
      {img}
    </span>
  ) : (
    <>
      {ground}
      {img}
    </>
  )
}

interface FitGroundProps {
  /** The photo's width over its height (the data). */
  ratio: number
  /** The frame's width over its height. */
  aspect: number
  turn: number
  focus: { x: number; y: number }
  /** The picture element's own box: its quarter turn and its flip. */
  box: CSSProperties
  tone: string | undefined
}

/** The ground of a frame at `Fit` (Designer Spec rd-demo-book-1 3, Designer decision): the picture's own box, the
 *  picture's element box fitted to the photo's ratio and placed by the focus point as `object-position` places it,
 *  so the paper shows beside it before and after the picture arrives. */
function FitGround({ ratio, aspect, turn, focus, box, tone }: FitGroundProps) {
  // a quarter turn draws the picture in a box of the frame's sides swapped
  const shape = turn % 2 === 0 ? aspect : 1 / aspect
  const w = ratio > shape ? 1 : ratio / shape
  const h = ratio > shape ? shape / ratio : 1
  return (
    <span className="pk-slot-fit" aria-hidden="true" style={box}>
      <span
        data-ground=""
        style={{
          left: pct((1 - w) * focus.x),
          top: pct((1 - h) * focus.y),
          width: pct(w),
          height: pct(h),
          ...groundVars(tone),
        }}
      />
    </span>
  )
}
