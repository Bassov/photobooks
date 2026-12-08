import { place } from "../../design/demo/place"
import type { Frame } from "../demo/layouts"

/** Arrange's quiet `+` (Designer spec rd-demo-1 4.4; Studio kit.css `.k-over.is-quiet`, accepted `03`): a text
 *  frame's line is left out. 13 × 13 inside the frame's lower right corner, 1 px of ink at 60 % around it; not a
 *  control (no tooltip, no pointer, hidden from assistive tech). Over the paper, in the paper's own box. */
export function QuietOver({ frame }: { frame: Frame }) {
  return (
    <div className="pk-quiet-over-box" style={place(frame)}>
      <span className="pk-quiet-over" aria-hidden>
        +
      </span>
    </div>
  )
}
