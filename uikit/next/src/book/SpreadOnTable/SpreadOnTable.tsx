import { useLayoutEffect, useRef, useState } from "react"
import type { SampleBook } from "../demo/book"
import { SpreadPaper } from "../SpreadPaper/SpreadPaper"
import "./SpreadOnTable.css"

/** The spread's width over its height (two 28 × 21 cm pages). */
const ASPECT = 560 / 210
/** The bar under the spread (48) and its margins: the spread is centred in what is left above it. */
const BAR_ZONE = 76
/* The Studio sets the spread one pixel over, when needed, so the guides of pages 7–8 fall on even pixels
   (kit.js `GUIDES`: the tall photo's left edge, the hero's lower edge); every spread keeps that rule. */
const EVEN = { x: 424 / 560, y: 102.5 / 210 }

interface Place {
  left: number
  top: number
  width: number
}

/** Where the spread stands in an area (Studio kit.js `canvas` and `place`): as large as fits 56 px narrower
 *  than the area and 40 px lower than it less the bar's zone, centred on whole pixels. */
function placeIn(area: HTMLElement): Place {
  const o = area.getBoundingClientRect()
  const W = area.clientWidth
  const H = area.clientHeight - BAR_ZONE
  const width = Math.floor(Math.min(W - 56, (H - 40) * ASPECT))
  const height = width / ASPECT
  let left = Math.round((W - width) / 2)
  let top = Math.round((H - height) / 2)
  if (Math.round(o.left + left + EVEN.x * width) % 2) left += 1
  if (Math.round(o.top + top + EVEN.y * height) % 2) top += 1
  return { left, top, width }
}

export interface SpreadOnTableProps {
  book: SampleBook
  index: number
}

/** A spread on the table in Arrange (Studio `03`, editor.css `.st-paper`): the paper, lifted, above the bar. */
export function SpreadOnTable({ book, index }: SpreadOnTableProps) {
  const area = useRef<HTMLDivElement>(null)
  const [place, setPlace] = useState<Place | null>(null)
  useLayoutEffect(() => {
    const el = area.current
    if (!el) return
    const measure = () => setPlace(placeIn(el))
    measure()
    const ro = new ResizeObserver(measure)
    ro.observe(el)
    return () => ro.disconnect()
  }, [])
  return (
    <div ref={area} className="pk-ontable">
      {place ? (
        <div className="pk-ontable-paper" style={{ left: place.left, top: place.top, width: place.width }}>
          <SpreadPaper book={book} index={index} />
        </div>
      ) : null}
    </div>
  )
}
