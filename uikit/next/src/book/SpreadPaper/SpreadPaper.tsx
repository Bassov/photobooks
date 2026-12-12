import { type CSSProperties, useContext } from "react"
import { Icon } from "../../ui/Icon/Icon"
import type { Photo, SampleBook } from "../demo/book"
import { DropsContext, isFull, whitePages } from "../demo/dropPlaces"
import type { Frame } from "../demo/layouts"
import { DEFAULT_MASTER, MASTER_OF } from "../../masters/demo/masters"
import { MAT_COLOR, masterAt, paperOf, printed, type StyleLook } from "../demo/paper"
import { PageDrop } from "../PageDrop/PageDrop"
import { PaperItem } from "./PaperItem"
import { paperSrc } from "./paperSrc"
import { PaperText } from "./PaperText"
import { paperTypeVars } from "./paperTone"
import { atWidth } from "../../sample/photos"
import { ratioOf, toneOf } from "../../frame/demo/sampleBook"
import { groundOf, Picture } from "../../ui/Picture/Picture"
import "./SpreadPaper.css"

/** The width a cell of the whole book asks of the sample's host (Designer Spec rd-demo-book 2). */
const CELL_WIDTH = 640

const pct = (f: number) => `${(f * 100).toFixed(3)}%`

/** A spread's width over its height (two 28 × 21 cm pages). */
export const SPREAD_ASPECT = 560 / 210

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

export const NO_CROP: Crop = { zoom: 100, x: 0, y: 0, turn: 0 }

export interface SlotProps {
  frame: Frame
  /** The photo in the frame; `null` leaves it empty; a photo whose file is `missing` leaves the triangle. */
  photo: Photo | null
  /** Its place in the layout (`data-slot`). */
  index?: number
  crop?: Crop
  /** The frame's style (mm of the paper): the line inside its edge, the mat inside the line, the photo inside the mat. */
  look?: StyleLook | undefined
  /** The style's key (`data-style`). */
  styleKey?: string | undefined
  /** Its turn in degrees, about its middle: photo, crop, mat, line and corners turn with it. */
  angle?: number | undefined
  /** Where Design moved or sized it (fractions of the spread); `frame` when left out. */
  box?: Frame | undefined
  /** Design's id of the styled frame (`data-styled`). */
  styledId?: string | undefined
  /** Draw the photo as a cell of the whole book: the sample's picture at 640, loaded lazily (Designer Spec
   *  rd-demo-book 2); any other source as given. */
  tile?: boolean | undefined
  /** `contain` shows the whole photo inside the frame (Design's `Fit`); it covers the frame by default. */
  fit?: "cover" | "contain" | undefined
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

/** One frame of a spread (Studio engine.js `renderSpread`'s `.pb-slot`, `slotImg`): the photo covers it from its
 *  focus point, or the frame stands empty. A crop zooms, moves and turns the photo under the frame. */
export function Slot({ frame, photo, index, crop, look, styleKey, angle, box, styledId, tile, fit }: SlotProps) {
  const at = box ?? frame
  const kind = !photo ? "empty" : photo.missing ? "missing" : "photo"
  /* while its picture is on its way the frame is its photo's colour (Designer Spec rd-demo-book-1 3): on the frame,
     or inside the mat and the line with a style; at `Fit` the picture's own box holds it (`FitGround`). Once the
     picture is there the ground goes (SpreadPaper.css `[data-ground]`): the spread's own ground is under it again */
  const ground = photo && !photo.missing && fit !== "contain" ? groundVars(toneOf(photo.src)) : undefined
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
    <SlotPhoto photo={photo} frame={at} crop={crop} tile={tile === true} contain={fit === "contain"} />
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
const lookVars = (look: StyleLook) =>
  ({
    "--pk-mat": String(look.mat),
    "--pk-line": String(look.line),
    "--pk-corners": String(look.corners),
    "--pk-mat-color": look.mat > 0 ? MAT_COLOR : "transparent",
  }) as CSSProperties

interface SlotPhotoProps {
  photo: Photo
  frame: Frame
  crop: Crop | undefined
  tile: boolean
  contain: boolean
}

/** A frame's ground while its picture is on its way (`groundOf`) as the `--pk-ground` a `[data-ground]` paints. */
const groundVars = (tone: string | undefined) =>
  ({ "--pk-ground": groundOf(tone).backgroundColor }) as CSSProperties

/** The photo covering its frame from its focus point (or whole inside it, `contain`); a crop zooms, moves and turns
 *  it under the frame. */
function SlotPhoto({ photo, frame, crop, tile, contain }: SlotPhotoProps) {
  const ratio = ratioOf(photo.src)
  const look = cropLook(crop)
  const box = turned(frame, crop?.turn ?? 0)
  const img = (
    <Picture
      src={tile ? atWidth(photo.src, CELL_WIDTH) : paperSrc(photo.src)}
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
        tone={toneOf(photo.src)}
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

/** The spread's box: its width, and its paper's colour (`--page`, which `.pk-spread` paints) with the type that
 *  reads on it (`paperTone.ts`); none for the kit's paper. */
function groundStyle(ground: string | undefined, width: number | undefined): CSSProperties | undefined {
  if (ground === undefined && width === undefined) return undefined
  return {
    ...(width === undefined ? {} : { width }),
    ...(ground === undefined ? {} : { "--page": ground, ...paperTypeVars(ground) }),
  } as CSSProperties
}

export interface SpreadPaperProps {
  book: SampleBook
  /** Which spread: 0 is pages 1–2. */
  index: number
  /** Its width in px; the whole width of its box when left out. */
  width?: number
  /** The crop of each frame, in order (none: each photo as it was placed). */
  crops?: readonly Crop[]
  /** The caption under each frame's photo, in order (`""`: no caption); the spread's own when left out. */
  captions?: readonly string[]
  /** The size of `Add here` on its white pages while tray photos are carried (rd-book B6): on the table, or in a cell
   *  of the whole book. */
  dropSize?: "table" | "cell"
  /** The spread's master (`A` draws its running heads and page numbers); the sample book's when left out. */
  master?: string | null
  /** A text frame's text left out (its box) or no longer (`null`), by the frame's id: Arrange's quiet `+`. */
  onOver?: (id: string, box: Frame | null) => void
  /** `print` draws the paper as it prints (Preview, the site: `printed`); the editor's by default. */
  as?: "editor" | "print"
}

/** A spread of the book as paper (Studio engine.css `.pb-spread`; Designer spec rd-demo-1 3, 4.1): two pages of
 *  `--page`, what the master adds (running heads, page numbers), the layers Design made (the frames of its layout
 *  with their photos, text frames among them), the captions, the fold's shade over them. The height follows from
 *  the page (28 × 21 cm). A caption at rest is the book's own type (`.pb-caption`), its first letter under the
 *  photo's left edge, a little under the photo (hand-off 4.5; Designer decision: where the field's text stood). An
 *  empty text frame is Design's alone. While tray photos are carried each page with no frame shows its `PageDrop`,
 *  unless the spread holds 6 photos (`data-full`: no mark, a drop on it is refused; rd-book hand-off 4.3). */
export function SpreadPaper({
  book,
  index,
  width,
  crops,
  captions,
  dropSize,
  master,
  onOver,
  as = "editor",
}: SpreadPaperProps) {
  const drops = useContext(DropsContext)
  const spread = book.spreads[index]
  if (!spread) return null
  const full = isFull(spread)
  const made = paperOf(
    book,
    index,
    // a spread the sample gives no master (`null`, pages 109–110) draws none; one past the sample's end takes A
    master === undefined ? masterAt(book, index, index < MASTER_OF.length ? (MASTER_OF[index] ?? null) : DEFAULT_MASTER) : master,
  )
  const paper = as === "print" ? printed(made) : made
  // the captions given, else the ones the spread starts with (`Spread.captions`)
  const shown = captions ?? spread.captions
  return (
    <div
      className="pk-spread"
      role="group"
      aria-label={`Pages ${spread.pages}`}
      data-layout={spread.layout.id}
      data-full={full ? "" : undefined}
      style={groundStyle(paper.ground, width)}
    >
      {paper.items.map((item) => (
        <PaperItem key={item.id} item={item} />
      ))}
      {paper.layers.map((layer) => {
        if (layer.kind === "text")
          return layer.lines.every((l) => l === "") ? null : (
            <PaperText
              key={layer.id}
              frame={layer.box}
              lines={layer.lines}
              textStyle={layer.textStyle}
              onOver={(over) => onOver?.(layer.id, over ? layer.box : null)}
            />
          )
        const i = layer.slot
        const frame = spread.layout.frames[i]
        return frame ? (
          <Slot
            key={`slot-${String(i)}`}
            index={i}
            frame={frame}
            box={layer.box}
            photo={spread.photos[i] ?? null}
            crop={crops?.[i]}
            look={layer.look}
            styleKey={layer.styleKey}
            angle={layer.angle}
            tile={dropSize === "cell"}
          />
        ) : null
      })}
      {spread.layout.frames.map((frame, i) =>
        shown?.[i] && spread.photos[i] ? (
          <p
            key={`caption-${String(i)}`}
            className="pk-caption"
            data-slot={i}
            style={{ left: pct(frame.x), top: `calc(${pct(frame.y + frame.h)} + 0.65cqw)` }}
          >
            {shown[i]}
          </p>
        ) : null,
      )}
      <div className="pk-spread-gutter" />
      {drops && !full
        ? whitePages(spread.layout).map((side) => <PageDrop key={side} side={side} size={dropSize} />)
        : null}
    </div>
  )
}
