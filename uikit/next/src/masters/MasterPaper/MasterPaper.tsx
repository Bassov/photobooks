import type { CSSProperties } from "react"
import { GridUnder } from "../../design/GridUnder/GridUnder"
import { HEAD, SPREAD_MM } from "../../design/demo/spreads"
import { gridOfMaster, type Master, numbersOn } from "../demo/masters"
import "./MasterPaper.css"

const MX = 18 / SPREAD_MM.w
const MY = 18 / SPREAD_MM.h
/** Where B's `Chapter title` stands (Studio kit.js `masterEl`: its baseline on the deep top margin, 0.36 of the page);
 *  a text of the master, so it stays where it is when the grid changes. */
export const TITLE_TOP = 0.36 - 0.035
const pct = (f: number) => `${(f * 100).toFixed(3)}%`

export interface MasterPaperProps {
  /** The master: A (running heads), B (`Chapter title`), or a master just made (nothing but its grid; kit.js
   *  `masterNewEl`). Its grid and its page-number switch are drawn as they stand (rd-masters M9: live). */
  master: Master
  /** The paper's width in px; its height follows the spread (560 / 210). */
  width: number
}

/** A master's spread drawn small (rd-masters Spec 3 `MasterPaper`; Studio kit.js `masterEl` with `mini`): a blank
 *  spread with the master's grid (rd-design `GridUnder`), what it adds to its spreads (A's running heads, B's
 *  `Chapter title`) and the page numbers' `#` chips while its switch is on. Book content, sized in cqw of the paper. */
export function MasterPaper({ master, width }: MasterPaperProps) {
  const a = master.letter === "A"
  const b = master.letter === "B"
  const yT = MY * 0.52
  const yB = 1 - MY * 0.52
  return (
    <div
      className="pk-master-paper"
      data-master={master.letter}
      aria-hidden="true"
      style={{ width, "--pk-px": "1px" } as CSSProperties}
    >
      <GridUnder grid={gridOfMaster(master)} />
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
        <span className="pk-mp-title" style={{ left: pct(MX), top: pct(TITLE_TOP) }}>
          Chapter title
        </span>
      ) : null}
      {numbersOn(master) ? (
        <>
          <span className="pk-mp-chip" style={{ left: pct(MX), top: pct(yB) }}>
            #
          </span>
          <span className="pk-mp-chip" data-side="r" style={{ left: pct(1 - MX), top: pct(yB) }}>
            #
          </span>
        </>
      ) : null}
      <div className="pk-spread-gutter" />
    </div>
  )
}
