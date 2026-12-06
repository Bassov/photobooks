import type { CSSProperties } from "react"
import type { Photo, SampleBook } from "../demo/book"
import type { Frame } from "../demo/layouts"
import "./SpreadPaper.css"

const pct = (f: number) => `${(f * 100).toFixed(3)}%`

export interface SlotProps {
  frame: Frame
  /** The photo in the frame; `null` leaves it empty. The missing kind comes with B13. */
  photo: Photo | null
}

/** One frame of a spread (Studio engine.js `renderSpread`'s `.pb-slot`, `slotImg`): the photo covers it from its
 *  focus point, or the frame stands empty. */
export function Slot({ frame, photo }: SlotProps) {
  const place: CSSProperties = { left: pct(frame.x), top: pct(frame.y), width: pct(frame.w), height: pct(frame.h) }
  if (!photo) return <div className="pk-slot" data-kind="empty" style={place} />
  return (
    <div className="pk-slot" data-kind="photo" style={place}>
      <img
        src={photo.src}
        alt={photo.alt}
        draggable={false}
        style={{ objectPosition: `${pct(photo.focus.x)} ${pct(photo.focus.y)}` }}
      />
    </div>
  )
}

export interface SpreadPaperProps {
  book: SampleBook
  /** Which spread: 0 is pages 1–2. */
  index: number
  /** Its width in px; the whole width of its box when left out. */
  width?: number
}

/** A spread of the book as paper (Studio engine.css `.pb-spread`): two pages of `--page`, the frames of its
 *  layout with their photos, the fold's shade over them. The height follows from the page (28 × 21 cm). */
export function SpreadPaper({ book, index, width }: SpreadPaperProps) {
  const spread = book.spreads[index]
  if (!spread) return null
  return (
    <div
      className="pk-spread"
      role="group"
      aria-label={`Pages ${spread.pages}`}
      data-layout={spread.layout.id}
      style={width === undefined ? undefined : { width }}
    >
      {spread.layout.frames.map((frame, i) => (
        <Slot key={i} frame={frame} photo={spread.photos[i] ?? null} />
      ))}
      <div className="pk-spread-gutter" />
    </div>
  )
}
