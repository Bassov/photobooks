import type { Frame } from "../../book/demo/layouts"
import { Icon } from "../../ui/Icon/Icon"
import "./LockMark.css"

export interface LockMarkProps {
  /** The locked frame, as fractions of the spread (of its turned box when it is turned: the mark turns with it). */
  frame: Frame
  /** Outside the frame: its handle set on the screen is `sides` or `corners` (addendum rd-masters-1 4.3). */
  out?: boolean
}

const at = (f: number, d: number) => `calc(${String(f * 100)}% + ${String(d)} * var(--pk-px))`

/** The lock of a locked frame (Studio kit.css `.k-lockmark`, `.k-lockmark.is-in`, `.is-out`; Designer spec
 *  rd-design 3): a 20 × 20 ink square, radius 6, with the 12 px lock in `--on-ink`. Inside the frame's top right
 *  corner, 6 px in (right − 26, top + 6); on a frame with a short side outside it, its left 8 px right of the
 *  frame's right edge and its top 2 px above the frame's top. Screen pixels at any zoom; drawing only. */
export function LockMark({ frame, out = false }: LockMarkProps) {
  const right = frame.x + frame.w
  return (
    <span
      className="pk-lockmark"
      data-at={out ? "out" : "in"}
      style={{ left: at(right, out ? 8 : -26), top: at(frame.y, out ? -2 : 6) }}
      aria-hidden="true"
    >
      <Icon name="lock" />
    </span>
  )
}
