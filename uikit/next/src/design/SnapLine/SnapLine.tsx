import "./SnapLine.css"

/** Where the line stands, as fractions of the spread: upright at `x` from `y0` down to `y1`, or lying at `y` from
 *  `x0` to `x1`. */
export type SnapLineProps =
  | { axis: "v"; x: number; y0: number; y1: number }
  | { axis: "h"; y: number; x0: number; x1: number }

const pct = (v: number) => `${(v * 100).toFixed(4)}%`

/** The snap line (Studio kit.css `.k-snap`, `.k-snap.is-h`; Designer spec rd-design 3): 1 px magenta on the pixel
 *  just left of (upright) or just above (lying) the edge that caught, a 9 px tick at its top or its left end,
 *  screen pixels at any zoom. */
export function SnapLine(props: SnapLineProps) {
  const style =
    props.axis === "v"
      ? { left: pct(props.x), top: pct(props.y0), height: pct(props.y1 - props.y0) }
      : { top: pct(props.y), left: pct(props.x0), width: pct(props.x1 - props.x0) }
  return <div className="pk-snap-line" data-axis={props.axis} style={style} aria-hidden="true" />
}
