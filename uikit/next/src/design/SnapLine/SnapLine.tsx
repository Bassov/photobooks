import "./SnapLine.css"

export interface SnapLineProps {
  /** Where the line stands, as a fraction of the spread's width. */
  x: number
  /** Its top and lower end, as fractions of the spread's height. */
  y0: number
  y1: number
}

const pct = (v: number) => `${(v * 100).toFixed(4)}%`

/** The snap line standing upright (Studio kit.css `.k-snap`; Designer spec rd-design 3): 1 px magenta on the pixel
 *  just left of the edge that caught, a 9 × 1 tick at its top, screen pixels at any zoom. The lying line is D5's. */
export function SnapLine({ x, y0, y1 }: SnapLineProps) {
  return (
    <div
      className="pk-snap-line"
      style={{ left: pct(x), top: pct(y0), height: pct(y1 - y0) }}
      aria-hidden="true"
    />
  )
}
