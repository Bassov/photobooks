import type { Frame } from "../../book/demo/layouts"
import { place } from "../demo/place"
import { type FrameEdge, FrameOutline } from "../FrameOutline/FrameOutline"
import "./NewFrame.css"

export interface NewFrameProps {
  /** Where the frame being drawn stands, as fractions of the spread. */
  frame: Frame
  /** Edges a snap line stands on: no line there (D4's rule). */
  open?: readonly FrameEdge[]
}

/** A frame being drawn with the Frame tool (Studio kit.css `.k-newframe` + `.k-sel`; Designer spec rd-design 3):
 *  the empty frame's ground with its 1 px inside, the selection's 2 px line outside, no handles, no words. */
export function NewFrame({ frame, open }: NewFrameProps) {
  return (
    <>
      <div className="pk-newframe" style={place(frame)} aria-hidden="true" />
      <FrameOutline frame={frame} state="selected" open={open} />
    </>
  )
}
