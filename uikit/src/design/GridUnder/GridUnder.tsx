import type { CSSProperties } from "react"
import type { Frame } from "../../book/types"
import { DEFAULT_SPREAD_MM, type DesignGrid, gridOf, type SpreadMm } from "../types"
import "./GridUnder.css"

const pct = (f: number) => `${(f * 100).toFixed(4)}%`
const place = (r: Partial<Frame> & { x: number; y: number }): CSSProperties => ({
  left: pct(r.x),
  top: pct(r.y),
  width: r.w === undefined ? undefined : pct(r.w),
  height: r.h === undefined ? undefined : pct(r.h),
})

/** The layout grid behind the photographs on both pages (Studio kit.css `.k-col`, `.k-rowline`, `.k-margin`;
 *  kit.js `gridInto`): a cyan band a column, the two lines of each row gap, the margin box. `spreadMm`: the
 *  spread's size the grid's millimetres are of (the kit's 560 × 210 when not given). */
export function GridUnder({ grid, spreadMm = DEFAULT_SPREAD_MM }: { grid: DesignGrid; spreadMm?: SpreadMm }) {
  const g = gridOf(grid, spreadMm)
  const sides = [0, 1] as const
  return (
    <div className="pk-grid-under" aria-hidden="true">
      {sides.map((side) => {
        const box = g.box(side)
        return [
          ...Array.from({ length: grid.cols }, (_, c) => (
            <div
              key={`c${String(side)}-${String(c)}`}
              className="pk-grid-col"
              style={place({ x: g.colX(side, c), y: box.y, w: g.colW, h: box.h })}
            />
          )),
          ...Array.from({ length: grid.rows - 1 }, (_, i) => {
            const y = g.rowY(i + 1) - g.rowGap
            return [
              <div key={`r${String(side)}-${String(i)}a`} className="pk-grid-row" style={place({ x: box.x, y, w: box.w })} />,
              <div
                key={`r${String(side)}-${String(i)}b`}
                className="pk-grid-row"
                style={place({ x: box.x, y: y + g.rowGap, w: box.w })}
              />,
            ]
          }),
          <div key={`m${String(side)}`} className="pk-grid-margin" style={place(box)} />,
        ]
      })}
    </div>
  )
}
