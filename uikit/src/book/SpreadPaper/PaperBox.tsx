import type { CSSProperties, ReactNode } from "react"
import "./SpreadPaper.css"

export interface PaperBoxProps {
  /** Its name (`7–8`), read as `Pages 7–8`. */
  pages: string
  /** The layout's id (`data-layout`). */
  layout?: string | undefined
  /** The spread holds as many photos as it can take (`data-full`). */
  full?: boolean | undefined
  /** The box's own style: its width (px; the whole width of its box when left out) and its paper's colour
   *  (`--page`, which `.pk-spread` paints) with the type that reads on it; none for the kit's paper. */
  style?: CSSProperties | undefined
  /** What lies on the paper, under the fold's shade. */
  children?: ReactNode
  /** What lies over the fold's shade (the drop places). */
  over?: ReactNode
  /** A single page (the book's first on the right, its last on the left; rd-prod-w2-1 §3.2): the box is that one
   *  page, half the spread, read as `Page 1`, and the fold's shade is cut by it on its bound edge. */
  side?: "left" | "right" | undefined
}

/** A spread's paper box (Studio engine.css `.pb-spread`, rd-prod-w2 §3 K4): two pages of `--page`, the height
 *  following from the page (28 × 21 cm), what it holds, then the fold's shade, then what lies over it. */
export function PaperBox({ pages, layout, full, style, children, over, side }: PaperBoxProps) {
  return (
    <div
      className="pk-spread"
      role="group"
      aria-label={`${side ? "Page" : "Pages"} ${pages}`}
      data-side={side}
      data-layout={layout}
      data-full={full ? "" : undefined}
      style={style}
    >
      {children}
      <div className="pk-spread-gutter" />
      {over}
    </div>
  )
}
