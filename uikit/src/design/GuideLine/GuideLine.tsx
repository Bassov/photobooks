import type { MouseEvent, PointerEvent } from "react"
import type { DesignGuide } from "../demo/spreads"
import "./GuideLine.css"

export interface GuideLineProps {
  /** `v` stands upright, `h` lies across. */
  axis: DesignGuide["axis"]
  /** Where: a fraction of the spread's width (`v`) or height (`h`). */
  at: number
  /** A master's guide: it does not move, so it shows no resize cursor. */
  locked?: boolean
  /** Its id, for the press (`data-guide`). */
  id: string
  /** A host that takes the strip's press itself (rd-masters M15: a master's guide on a spread); without it the
   *  Design table reads the press by `data-guide`. */
  onPress?: (e: PointerEvent<HTMLDivElement>) => void
  /** A right click on the strip (client px; rd-masters M15: `ItemMenu`). The browser's menu does not open. */
  onMenu?: (x: number, y: number) => void
}

const pct = (v: number) => `${(v * 100).toFixed(4)}%`

/** A guide (Studio kit.css `.k-guide`, kit.js `guides`; Designer spec rd-design 3): 1 px cyan across the whole table
 *  (three spreads beyond each side, as the Studio draws it), on a 7 px hit strip centred on it that takes the press.
 *  Screen pixels at any zoom (`--pk-px`). */
export function GuideLine({ axis, at, locked, id, onPress, onMenu }: GuideLineProps) {
  return (
    <div
      className="pk-guide"
      data-guide={id}
      data-axis={axis}
      data-locked={locked ? "" : undefined}
      style={axis === "v" ? { left: pct(at) } : { top: pct(at) }}
      aria-hidden="true"
      onPointerDown={onPress}
      onContextMenu={
        onMenu
          ? (e: MouseEvent<HTMLDivElement>) => {
              e.preventDefault()
              e.stopPropagation()
              onMenu(e.clientX, e.clientY)
            }
          : undefined
      }
    />
  )
}
