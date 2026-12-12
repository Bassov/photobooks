import type { CSSProperties } from "react"
import { toneOf } from "../../cover/photoTone"
import { groundOf, Picture } from "../../ui/Picture/Picture"
import { PRINTS } from "../demo/library"
import "./EmptyBook.css"

export interface EmptyBookProps {
  /** A folder is carried over the window: the book rises 6 px, the prints straighten (420 ms, the spring). */
  lifted?: boolean
  className?: string
}

/** The open blank book of the first run with three loose prints around it (spec rd-start 3). A picture:
 *  `aria-hidden`, nothing to focus. */
export function EmptyBook({ lifted, className }: EmptyBookProps) {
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
      {PRINTS.map((p) => (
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
          <span className="pk-print-photo" style={groundOf(toneOf(p.src))}>
            <Picture src={p.src} alt="" />
          </span>
        </div>
      ))}
    </div>
  )
}
