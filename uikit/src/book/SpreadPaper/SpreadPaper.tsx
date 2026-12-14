import { type CSSProperties, useContext } from "react"
import type { Photo, SampleBook } from "../demo/book"
import { DropsContext, isFull, whitePages } from "../demo/dropPlaces"
import { DEFAULT_MASTER, MASTER_OF } from "../../masters/demo/masters"
import { masterAt, paperOf, printed } from "../demo/paper"
import { PageDrop } from "../PageDrop/PageDrop"
import { PaperBox } from "./PaperBox"
import { PaperItem } from "./PaperItem"
import { paperSrc } from "./paperSrc"
import { PaperText } from "./PaperText"
import { paperTypeVars } from "./paperTone"
import { type Crop, Slot as SlotView, type SlotProps as SlotViewProps } from "./Slot"
import type { Frame } from "../types"
import { atWidth } from "../../sample/photos"
import { ratioOf, toneOf } from "../../frame/demo/sampleBook"
import "./SpreadPaper.css"

export { type Crop, NO_CROP, SPREAD_ASPECT, straightenScale } from "./Slot"

/** The width a cell of the whole book asks of the sample's host (Designer Spec rd-demo-book 2). */
const CELL_WIDTH = 640

const pct = (f: number) => `${(f * 100).toFixed(3)}%`

export interface SlotProps extends Omit<SlotViewProps, "photo" | "srcAt"> {
  /** The sample's photo in the frame; `null` leaves it empty; a photo whose file is `missing` leaves the triangle. */
  photo: Photo | null
}

/** The sample's picture of `src`: as a cell of the whole book at 640, loaded lazily (Designer Spec rd-demo-book 2);
 *  on the paper at the paper's size (`paperSrc`). */
const cellSrc = (src: string) => atWidth(src, CELL_WIDTH)

/** One frame of the sample book (`Slot.tsx` draws it): the sample picture's tone, ratio and address. */
export function Slot({ photo, tile, ...rest }: SlotProps) {
  return (
    <SlotView
      {...rest}
      tile={tile}
      photo={photo && { ...photo, tone: toneOf(photo.src), ratio: ratioOf(photo.src) }}
      srcAt={tile ? cellSrc : paperSrc}
    />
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

/** A spread of the sample book as paper (Studio engine.css `.pb-spread`; Designer spec rd-demo-1 3, 4.1), drawn in
 *  a `PaperBox`: what the master adds (running heads, page numbers), the layers Design made (the frames of its
 *  layout with their photos as `Slot`s, text frames among them), the captions, the fold's shade over them. A caption
 *  at rest is the book's own type (`.pb-caption`), its first letter under the photo's left edge, a little under the
 *  photo (hand-off 4.5; Designer decision: where the field's text stood). An empty text frame is Design's alone.
 *  While tray photos are carried each page with no frame shows its `PageDrop`, unless the spread holds 6 photos
 *  (`data-full`: no mark, a drop on it is refused; rd-book hand-off 4.3). */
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
    <PaperBox
      pages={spread.pages}
      layout={spread.layout.id}
      full={full}
      style={groundStyle(paper.ground, width)}
      over={
        drops && !full
          ? whitePages(spread.layout).map((side) => <PageDrop key={side} side={side} size={dropSize} />)
          : null
      }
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
    </PaperBox>
  )
}
