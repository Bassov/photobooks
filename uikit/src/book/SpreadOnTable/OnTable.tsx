import { type MouseEvent, type ReactNode, useLayoutEffect, useRef, useState } from "react"
import { SPREAD_ASPECT } from "../SpreadPaper/Slot"
import type { Frame } from "../types"
import { QuietOver } from "./QuietOver"
import "./SpreadOnTable.css"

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
 *  than the area and 40 px lower than it less the bar's zone, centred on whole pixels. `aspect` is the spread's
 *  width / height (M310: a book in another proportion than the sample's fits by its own). */
function placeIn(area: HTMLElement, aspect: number): Place {
  const o = area.getBoundingClientRect()
  const W = area.clientWidth
  const H = area.clientHeight - BAR_ZONE
  const width = Math.floor(Math.min(W - 56, (H - 40) * aspect))
  const height = width / aspect
  let left = Math.round((W - width) / 2)
  let top = Math.round((H - height) / 2)
  if (Math.round(o.left + left + EVEN.x * width) % 2) left += 1
  if (Math.round(o.top + top + EVEN.y * height) % 2) top += 1
  return { left, top, width }
}

export interface OnTableProps {
  /** The spread's paper (`SpreadPaper`, or the product's), drawn at the paper's width. */
  paper: ReactNode
  /** The text frames whose text is left out (fractions of the spread): a quiet `+` over each. */
  frames?: readonly Frame[]
  /** The table's name (`aria-label`); none when left out. */
  label?: string | undefined
  /** What stands over the paper in its own box (the selected photo's ring and bar). */
  children?: ReactNode
  /** A click anywhere on the table's area. */
  onClick?: (e: MouseEvent<HTMLDivElement>) => void
  /** A single page (rd-prod-w2-1 §3.3): the spread's box is found as for a spread, the paper is its half on this
   *  side; `frames` and what stands over it are then fractions of the page. Nothing is drawn in the other half. */
  side?: "left" | "right" | undefined
  /** The spread's proportion, width / height (both pages; M310): the place fits it. The sample's 56 × 21 when
   *  left out. */
  aspect?: number | undefined
}

/** The page's half of the spread's place: `W / 2` wide, moved right by `W / 2` for a right-hand page. */
function pageOf(place: Place, side: "left" | "right" | undefined): Place {
  if (!side) return place
  const width = place.width / 2
  return { left: place.left + (side === "right" ? width : 0), top: place.top, width }
}

/** A spread on the table in Arrange (Studio `03`, editor.css `.st-paper`; rd-prod-w2 §3 K4): the paper, lifted,
 *  centred above the bar, the quiet `+` of its `frames` and what stands over it. */
export function OnTable({ paper, frames, label, children, onClick, side, aspect = SPREAD_ASPECT }: OnTableProps) {
  const area = useRef<HTMLDivElement>(null)
  const [place, setPlace] = useState<Place | null>(null)
  useLayoutEffect(() => {
    const el = area.current
    if (!el) return
    const measure = () => setPlace(placeIn(el, aspect))
    measure()
    const ro = new ResizeObserver(measure)
    ro.observe(el)
    return () => ro.disconnect()
  }, [aspect])
  const at = place ? pageOf(place, side) : null
  return (
    <div ref={area} className="pk-ontable" aria-label={label} onClick={onClick}>
      {at ? (
        <div className="pk-ontable-paper" style={{ left: at.left, top: at.top, width: at.width }}>
          {paper}
          {frames?.map((frame, i) => (
            <QuietOver key={i} frame={frame} />
          ))}
          {children}
        </div>
      ) : null}
    </div>
  )
}
