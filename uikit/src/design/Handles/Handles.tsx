import type { Frame } from "../../book/demo/layouts"
import { place } from "../demo/place"
import { HANDLE_SETS, type HandleMode, handleSet } from "../demo/selection"
import "./Handles.css"

export interface HandlesProps {
  /** The selected frame, as fractions of the spread. */
  frame: Frame
  /** Its size on the screen in pixels: it picks the set (a side under 48 px is short). */
  screen: { w: number; h: number }
  /** The set a sizing drag began with, held while the handle is dragged; the box's own set when not given. */
  set?: HandleMode
}

const at = (f: number, d: number) => `calc(${String(f * 100)}% + ${String(d)} * var(--pk-px))`

/** The handles of one selected frame (Studio kit.css `.k-h`; Designer spec rd-design 3, addendum rd-masters-1 3.2):
 *  9 × 9 `--surface` squares in a 1.5 px ink ring, by the box's size on the screen eight on the line, four at the
 *  middles of the sides or four at the corners 6.5 px outside it, each with its whole 15 × 15 hit square and its
 *  sizing cursor. Screen pixels at any zoom. A press on a hit square sizes the frame by drag (`DesignTable`
 *  `onGrab`, D4); it selects nothing else and lets nothing go. */
export function Handles({ frame, screen, set }: HandlesProps) {
  const mode = set ?? handleSet(screen.w, screen.h).mode
  const hs = HANDLE_SETS[mode]
  return (
    <div className="pk-handles" style={place(frame)} data-handles={mode}>
      {hs.map((h) => (
        <span
          key={h.id}
          className="pk-handle"
          data-handle={h.id}
          style={{ left: at(h.fx, h.dx), top: at(h.fy, h.dy) }}
        />
      ))}
      {hs.map((h) => (
        <span
          key={h.id}
          className="pk-handle-hit"
          data-hit={h.id}
          style={{ left: at(h.fx, h.dx), top: at(h.fy, h.dy), cursor: h.cursor }}
        />
      ))}
    </div>
  )
}
