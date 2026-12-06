import "./SnapLabel.css"

export interface SnapLabelProps {
  /** What caught: `column 3`, `margin`, `frame edge`, `page middle`. */
  text: string
  /** The line's lower end, as fractions of the spread. */
  x: number
  y: number
}

const pct = (v: number) => `${(v * 100).toFixed(4)}%`

/** The snap line's label (Studio kit.css `.k-snaplabel`; Designer spec rd-design 3): mono 11 / 500 `--on-ink` on
 *  magenta, padding 4 6, radius 3, 19 tall, centred under the upright line's lower end, screen pixels at any zoom.
 *  The labels beside a lying line are D5's. */
export function SnapLabel({ text, x, y }: SnapLabelProps) {
  return (
    <div className="pk-snap-label" style={{ left: pct(x), top: pct(y) }} aria-hidden="true">
      {text}
    </div>
  )
}
