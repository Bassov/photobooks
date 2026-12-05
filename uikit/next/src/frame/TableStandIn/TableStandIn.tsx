import type { FrameView } from "../demo/state"
import "./TableStandIn.css"

/** Scaffolding until stage `rd-book` (spec 4.8): what stands on the table. The whole book: a line naming the
 *  stage; a spread: a blank sheet of two pages, 560 × 210 mm, fitted inside insets 56 / 56 / 120 / 56. */
export function TableStandIn({ view }: { view: FrameView }) {
  if (view === "book") return <p className="pk-standin-line">The whole book: stage rd-book</p>
  return (
    <div className="pk-standin-fit">
      <div className="pk-standin-sheet" role="img" aria-label="A blank spread" />
    </div>
  )
}
