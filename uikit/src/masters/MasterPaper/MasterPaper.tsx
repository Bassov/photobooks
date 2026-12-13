import type { CSSProperties } from "react"
import { GridUnder } from "../../design/GridUnder/GridUnder"
import { TextFrame } from "../../design/TextFrame/TextFrame"
import { SPREAD_MM } from "../../design/demo/spreads"
import { liveValues } from "../../design/demo/typing"
import { SAMPLE_BOOK } from "../../frame/demo/sampleBook"
import { gridOfMaster, MASTER_OF, type Master, numbersOn, pagesOfMaster, textsOf } from "../demo/masters"
import "./MasterPaper.css"

const MX = 18 / SPREAD_MM.w
const MY = 18 / SPREAD_MM.h
const pct = (f: number) => `${(f * 100).toFixed(3)}%`

export interface MasterPaperProps {
  /** The master: A (running heads), B (`Chapter title`), or a master just made (nothing but its grid; kit.js
   *  `masterNewEl`). Its grid, its texts and its page-number switch are drawn as they stand (rd-masters M9, M11:
   *  live). */
  master: Master
  /** The paper's width in px; its height follows the spread (560 / 210). */
  width: number
}

/** A master's spread drawn small (rd-masters Spec 3 `MasterPaper`; Studio kit.js `masterEl` with `mini`): a blank
 *  spread with the master's grid (rd-design `GridUnder`), its texts as its own page sets them (A's running heads, B's
 *  `Chapter title`, what was typed or drawn there; rd-design `TextFrame`, an empty one left out) and the page
 *  numbers' `#` chips while its switch is on. Book content, sized in cqw of the paper. */
export function MasterPaper({ master, width }: MasterPaperProps) {
  const yB = 1 - MY * 0.52
  const values = liveValues(undefined, SAMPLE_BOOK.title, pagesOfMaster(MASTER_OF, master.letter))
  return (
    <div
      className="pk-master-paper"
      data-master={master.letter}
      aria-hidden="true"
      style={{ width, "--pk-px": "1px" } as CSSProperties}
    >
      <GridUnder grid={gridOfMaster(master)} />
      {textsOf(master).map((f) =>
        f.lines?.some((l) => l !== "") ? (
          <TextFrame
            key={f.id}
            frame={f}
            lines={f.lines}
            textStyle={f.textStyle}
            of={{ id: `paper-${master.letter}-${f.id}`, align: f.align, values }}
          />
        ) : null,
      )}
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
