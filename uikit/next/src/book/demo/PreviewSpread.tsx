import { SpreadPaper } from "../SpreadPaper/SpreadPaper"
import type { SampleBook } from "./book"

/** Preview's widest flat spread (Designer spec rd-demo-1 3: 1296 at a 1440 window). */
const WIDEST = 1296

/** Preview's book in the demo's walk (Designer spec rd-demo 4.5, rd-demo-1 7 X6): the session's book drawn as it
 *  prints (`printed(paperOf(open, index))`), the spread the frame stands on, flat in Preview's slot. The book in the
 *  hand and the site's reader take the session's book with rd-demo-1 P4 / rd-demo X11 (`siteSpreadOf`). */
export function PreviewSpread({ book, index }: { book: SampleBook; index: number }) {
  return (
    <div className="pk-preview-spread" style={{ width: `min(${String(WIDEST)}px, 100%)` }}>
      <SpreadPaper book={book} index={index} as="print" />
    </div>
  )
}
