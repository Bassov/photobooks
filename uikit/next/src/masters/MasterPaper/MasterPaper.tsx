import type { CSSProperties } from "react"
import { GridUnder } from "../../design/GridUnder/GridUnder"
import { type DesignGrid, HEAD, SPREAD_MM } from "../../design/demo/spreads"
import "./MasterPaper.css"

/** A master's grid (Studio kit.js `masterEl`, `gridInto(under, { mi: G.mx })`): 6 × 4 a page, 18 mm on every side,
 *  5 mm gutters. Master B has a deep top margin (0.36 of the page) and three rows. */
const GRID_A: DesignGrid = { cols: 6, rows: 4, gutter: 5, rowGap: 5, margins: { top: 18, bottom: 18, inside: 18, outside: 18 } }
const GRID_B: DesignGrid = { ...GRID_A, rows: 3, margins: { ...GRID_A.margins, top: 0.36 * SPREAD_MM.h } }

/** A master's grid: B's own, A's for A and a master just made (rd-masters M8 draws it on the table). */
export const masterGrid = (master: string): DesignGrid => (master === "B" ? GRID_B : GRID_A)

const MX = 18 / SPREAD_MM.w
const MY = 18 / SPREAD_MM.h
const pct = (f: number) => `${(f * 100).toFixed(3)}%`

export interface MasterPaperProps {
  /** The master's letter: A (running heads, page numbers), B (`Chapter title`), or a master just made (A's grid and
   *  its page numbers, nothing else; kit.js `masterNewEl`). */
  master: string
  /** The paper's width in px; its height follows the spread (560 / 210). */
  width: number
}

/** A master's spread drawn small (rd-masters Spec 3 `MasterPaper`; Studio kit.js `masterEl` with `mini`): a blank
 *  spread with the master's grid (rd-design `GridUnder`), what it adds to its spreads (A's running heads, B's
 *  `Chapter title`) and the page numbers' `#` chips. Book content, sized in cqw of the paper. */
export function MasterPaper({ master, width }: MasterPaperProps) {
  const a = master === "A"
  const b = master === "B"
  const yT = MY * 0.52
  const yB = 1 - MY * 0.52
  return (
    <div
      className="pk-master-paper"
      data-master={master}
      aria-hidden="true"
      style={{ width, "--pk-px": "1px" } as CSSProperties}
    >
      <GridUnder grid={masterGrid(master)} />
      {a ? (
        <>
          <span className="pk-mp-head" style={{ left: pct(MX), top: pct(yT) }}>
            {HEAD}
          </span>
          <span className="pk-mp-head" data-side="r" style={{ left: pct(1 - MX), top: pct(yT) }}>
            {HEAD}
          </span>
        </>
      ) : null}
      {b ? (
        <span className="pk-mp-title" style={{ left: pct(MX), top: pct(GRID_B.margins.top / SPREAD_MM.h - 0.035) }}>
          Chapter title
        </span>
      ) : (
        <>
          <span className="pk-mp-chip" style={{ left: pct(MX), top: pct(yB) }}>
            #
          </span>
          <span className="pk-mp-chip" data-side="r" style={{ left: pct(1 - MX), top: pct(yB) }}>
            #
          </span>
        </>
      )}
      <div className="pk-spread-gutter" />
    </div>
  )
}
