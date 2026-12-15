import { place } from "../../book/place"
import type { Frame } from "../../book/types"
import "./FrameOutline.css"

/** An edge of the frame: left, right, top, bottom. */
export type FrameEdge = "l" | "r" | "t" | "b"

export interface FrameOutlineProps {
  /** Where the frame stands, as fractions of the spread. */
  frame: Frame
  /** `hover`: under the pointer, 1 px; `selected`: 2 px. */
  state: "hover" | "selected"
  /** Edges drawn without their line: a snap line stands there (D4). */
  open?: readonly FrameEdge[] | undefined
}

/** The ink line around a frame in Design (Studio kit.css `.k-hov`, `.k-sel`, `.k-sel.is-open-l`): outside its
 *  edge, in screen pixels at any zoom. Drawing only; the press and the hover belong to the frame's own box. */
export function FrameOutline({ frame, state, open }: FrameOutlineProps) {
  return (
    <div
      className="pk-frame-outline"
      data-state={state}
      data-open={open && open.length > 0 ? open.join(" ") : undefined}
      style={place(frame)}
      aria-hidden="true"
    />
  )
}
