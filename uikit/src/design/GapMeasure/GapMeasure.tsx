import type { EqualGaps } from "../demo/snap"
import { SnapLabel } from "../SnapLabel/SnapLabel"
import "./GapMeasure.css"

export interface GapMeasureProps {
  /** The equal gaps a moved frame holds to, as fractions of the spread. */
  gaps: EqualGaps
}

const pct = (v: number) => `${(v * 100).toFixed(4)}%`

/** Equal gaps (Studio kit.css `.k-gapmark`, `.k-snaplabel.is-under`; Designer spec rd-design 3 `GapMeasure`,
 *  hand-off 4.5, `37` 3.2): a 1 px magenta measure across each of the two gaps at half the frames' height, 9 px
 *  ticks at both ends, and one label 8 px under the frames, centred under the first gap. */
export function GapMeasure({ gaps }: GapMeasureProps) {
  const [first] = gaps.gaps
  return (
    <>
      {gaps.gaps.map(([x0, x1]) => (
        <div
          key={x0}
          className="pk-gap-mark"
          style={{ left: pct(x0), top: pct(gaps.y), width: pct(x1 - x0) }}
          aria-hidden="true"
        />
      ))}
      <SnapLabel text={gaps.label} x={(first[0] + first[1]) / 2} y={gaps.under} side="under" />
    </>
  )
}
