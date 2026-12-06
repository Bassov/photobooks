import type { CSSProperties } from "react"
import type { Frame } from "../../book/demo/layouts"
import { place } from "../demo/place"
import { HANDLES, handleHits } from "../demo/selection"
import "./Handles.css"

export interface HandlesProps {
  /** The selected frame, as fractions of the spread. */
  frame: Frame
  /** Its size on the screen in pixels (the hit squares shrink on a side under 30 px). */
  screen: { w: number; h: number }
}

const at = (f: number) => `${String(f * 100)}%`
const px = (n: number) => `calc(${n.toFixed(4)} * var(--pk-px))`

/** The eight handles of one selected frame (Studio kit.css `.k-h`; spec rd-design 3, addendum rd-design-1 4.1):
 *  9 × 9 `--surface` squares in a 1.5 px ink ring on the corners and the middles of the sides, each with its hit
 *  square and its sizing cursor. Screen pixels at any zoom. A press on a hit square sizes the frame by drag
 *  (`DesignTable` `onGrab`, D4); it selects nothing else and lets nothing go. */
export function Handles({ frame, screen }: HandlesProps) {
  const hits = handleHits(screen.w, screen.h)
  return (
    <div className="pk-handles" style={place(frame)}>
      {HANDLES.map((h) => (
        <span key={h.id} className="pk-handle" data-handle={h.id} style={{ left: at(h.fx), top: at(h.fy) }} />
      ))}
      {hits.map((h) => {
        const style: CSSProperties = {
          left: `calc(${at(h.fx)} - ${px(h.left)})`,
          top: `calc(${at(h.fy)} - ${px(h.up)})`,
          width: px(h.left + h.right),
          height: px(h.up + h.down),
          cursor: h.cursor,
        }
        return <span key={h.id} className="pk-handle-hit" data-hit={h.id} style={style} />
      })}
    </div>
  )
}
