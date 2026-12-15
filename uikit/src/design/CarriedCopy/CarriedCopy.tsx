import type { ReactNode } from "react"
import { place } from "../../book/place"
import type { Frame } from "../../book/types"
import type { DesignFrame } from "../types"
import { type FrameEdge, FrameOutline } from "../FrameOutline/FrameOutline"
import "./CarriedCopy.css"

export interface CarriedCopyProps {
  /** The copy where the pointer carries it (fractions of the spread). */
  frame: DesignFrame
  /** What the copy shows of the frame, on its whole box (the kit: the sample's `Slot` with the frame's photo; a
   *  text frame's copy shows none). */
  paper: ReactNode
  /** The frame's turn, degrees clockwise about its middle (D6). */
  angle?: number | undefined
  /** Edges a snap line stands on: no line there (D4's rule). */
  open?: readonly FrameEdge[] | undefined
}

const WHOLE: Frame = { x: 0, y: 0, w: 1, h: 1 }

/** A copy carried with Alt (Studio kit.css `.k-copy`; Designer spec rd-design 3, hand-off 4.1): the frame's photo at
 *  the frame's own size, the selection's 2 px line outside, no handles. A text frame's copy is its line only. */
export function CarriedCopy({ frame, paper, angle = 0, open }: CarriedCopyProps) {
  return (
    <div
      className="pk-carried-copy"
      data-copy={frame.id}
      style={{ ...place(frame), transform: angle === 0 ? undefined : `rotate(${String(angle)}deg)` }}
      aria-hidden="true"
    >
      {paper}
      <FrameOutline frame={WHOLE} state="selected" open={open} />
    </div>
  )
}
