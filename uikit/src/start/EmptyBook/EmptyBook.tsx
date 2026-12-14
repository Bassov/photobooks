import type { CSSProperties } from "react"
import { groundOf, Picture } from "../../ui/Picture/Picture"
import "./EmptyBook.css"

/** A loose print around the empty book (the kit's sample: `start/demo/library.ts` `PRINTS`). */
export interface LoosePrint {
  src: string
  /** The photo's colour while it is on its way; absent: the table (`groundOf`). */
  tone?: string | undefined
  /** Width ÷ height of the photograph. */
  ratio: number
  /** Width, left and top in % of the book; turn in degrees. */
  w: number
  x: number
  y: number
  r: number
}

export interface EmptyBookProps {
  /** The loose prints around the book (none: the book alone). */
  prints: readonly LoosePrint[]
  /** A folder is carried over the window: the book rises 6 px, the prints straighten (420 ms, the spring). */
  lifted?: boolean | undefined
  className?: string
}

/** The open blank book of the first run with three loose prints around it (spec rd-start 3). A picture:
 *  `aria-hidden`, nothing to focus. */
export function EmptyBook({ prints, lifted, className }: EmptyBookProps) {
  return (
    <div
      className={className ? `pk-ebook ${className}` : "pk-ebook"}
      aria-hidden="true"
      data-lifted={lifted ? "" : undefined}
    >
      <div className="pk-ebook-blank">
        <div className="pk-ebook-block" />
        <div className="pk-ebook-page" data-side="l" />
        <div className="pk-ebook-page" data-side="r" />
        <div className="pk-ebook-gutter" />
      </div>
      <div className="pk-ebook-shadow" />
      {prints.map((p) => (
        <div
          key={p.src}
          className="pk-print"
          style={
            {
              // as properties, so a narrow rule (FirstRun.css) can place a print again
              "--w": `${String(p.w)}%`,
              "--x": `${String(p.x)}%`,
              "--y": `${String(p.y)}%`,
              aspectRatio: String(p.ratio),
              "--r": `${String(p.r)}deg`,
            } as CSSProperties
          }
        >
          {/* the print's photo in its tone until the picture arrives (Designer Spec rd-demo-book-1 3), inside the
              print's white margin, which stays */}
          <span className="pk-print-photo" style={groundOf(p.tone)}>
            <Picture src={p.src} alt="" />
          </span>
        </div>
      ))}
    </div>
  )
}
