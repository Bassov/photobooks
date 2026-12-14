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
 *  than the area and 40 px lower than it less the bar's zone, centred on whole pixels. */
function placeIn(area: HTMLElement): Place {
  const o = area.getBoundingClientRect()
  const W = area.clientWidth
  const H = area.clientHeight - BAR_ZONE
  const width = Math.floor(Math.min(W - 56, (H - 40) * SPREAD_ASPECT))
  const height = width / SPREAD_ASPECT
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
}

/** A spread on the table in Arrange (Studio `03`, editor.css `.st-paper`; rd-prod-w2 §3 K4): the paper, lifted,
 *  centred above the bar, the quiet `+` of its `frames` and what stands over it. */
export function OnTable({ paper, frames, label, children, onClick }: OnTableProps) {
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
    <div ref={area} className="pk-ontable" aria-label={label} onClick={onClick}>
      {place ? (
        <div className="pk-ontable-paper" style={{ left: place.left, top: place.top, width: place.width }}>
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
