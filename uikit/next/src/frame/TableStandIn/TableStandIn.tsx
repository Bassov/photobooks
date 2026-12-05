import type { Insets } from "../Table/Table"
import type { FrameView } from "../demo/state"
import "./TableStandIn.css"

/** The insets the camera fits the stand-in's spread with (spec 4.8): top, right, bottom, left. */
export const STANDIN_INSETS: Insets = { top: 56, right: 56, bottom: 120, left: 56 }

/** Scaffolding until stage `rd-book` (spec 4.8): what stands on the table. The whole book: a line naming the
 *  stage; a spread: a blank sheet of two pages, 560 × 210 mm, drawn 1200 × 450 at 100 % (so the fit in Design at
 *  1440 × 900 reads 86 %, as the Studio's 05b); the table's camera fits it inside `STANDIN_INSETS`. */
export function TableStandIn({ view }: { view: FrameView }) {
  if (view === "book") return <p className="pk-standin-line">The whole book: stage rd-book</p>
  return <div className="pk-standin-sheet" role="img" aria-label="A blank spread" />
}
