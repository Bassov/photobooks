import "./SnapLabel.css"

/** Where the label stands from its point: `end` centred under an upright line's lower end; `left` and `right` 8 px
 *  beside a lying line's end, centred on it; `under` 8 px below the point, centred on it (equal gaps). */
export type SnapLabelSide = "end" | "left" | "right" | "under"

export interface SnapLabelProps {
  /** What caught: `column 3`, `margin`, `guide`, `frame edge`, `page middle`, `equal gaps, 5 mm`. */
  text: string
  /** Its point, as fractions of the spread: the upright line's lower end, the lying line's end, or the place under
   *  the first gap. */
  x: number
  y: number
  side?: SnapLabelSide
}

const pct = (v: number) => `${(v * 100).toFixed(4)}%`

/** The snap line's label (Studio kit.css `.k-snaplabel`, `.is-left`, `.is-side`, `.is-under`; Designer spec
 *  rd-design 3): mono 11 / 500 `--on-ink` on magenta, padding 4 6, radius 3, 19 tall, screen pixels at any zoom. */
export function SnapLabel({ text, x, y, side = "end" }: SnapLabelProps) {
  return (
    <div className="pk-snap-label" data-side={side} style={{ left: pct(x), top: pct(y) }} aria-hidden="true">
      {text}
    </div>
  )
}
