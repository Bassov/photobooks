import type { CSSProperties, ReactNode } from "react"
import { GridUnder } from "../../design/GridUnder/GridUnder"
import { TextFrame } from "../../design/TextFrame/TextFrame"
import type { DesignFrame, DesignGrid, SpreadMm } from "../../design/types"
import type { PartValues } from "../../design/typing"
import type { Master } from "../types"
import "./MasterPaper.css"

const pct = (f: number) => `${(f * 100).toFixed(3)}%`

/** What a master's paper draws, by value (rd-prod-w4 KM2): the host reads them off its book. */
export interface MasterLook {
  /** The master's layout grid (`GridUnder`). */
  grid: DesignGrid
  /** `Show on this master`: the page numbers' `#` chips. */
  numbers: boolean
  /** Its texts as its own page sets them; an empty one is left out. Not drawn when `paper` is given. */
  texts?: readonly DesignFrame[]
  /** What the texts' live parts say (`Title`, `Spread`…). */
  values?: PartValues
}

/** A host's own drawing of a master's paper, in place of the part's texts (the product: the engine's paper, D9). */
export type MasterPaperSlot = (master: Master, width: number) => ReactNode

export interface MasterPaperProps extends MasterLook {
  /** The master: A (running heads), B (`Chapter title`), or a master just made (nothing but its grid; kit.js
   *  `masterNewEl`). Its grid, its texts and its page-number switch are drawn as they stand (rd-masters M9, M11:
   *  live). */
  master: Master
  /** The paper's width in px; its height follows the spread. */
  width: number
  /** The spread's size in mm: the paper's shape, the grid's millimetres and the chips' 18 mm inset. */
  spreadMm: SpreadMm
  /** Drawn in place of the part's own texts (the kit passes none); the grid and the `#` chips stay the part's. */
  paper?: ReactNode
}

/** A master's spread drawn small (rd-masters Spec 3 `MasterPaper`; Studio kit.js `masterEl` with `mini`): a blank
 *  spread with the master's grid (rd-design `GridUnder`), its texts as its own page sets them (A's running heads, B's
 *  `Chapter title`, what was typed or drawn there; rd-design `TextFrame`, an empty one left out) or the host's
 *  `paper` in their place, and the page numbers' `#` chips while its switch is on. Book content, sized in cqw of the
 *  paper. */
export function MasterPaper({ master, width, spreadMm, grid, numbers, texts = [], values, paper }: MasterPaperProps) {
  const mx = 18 / spreadMm.w
  const yB = 1 - (18 / spreadMm.h) * 0.52
  return (
    <div
      className="pk-master-paper"
      data-master={master.letter}
      aria-hidden="true"
      style={
        { width, aspectRatio: `${String(spreadMm.w)} / ${String(spreadMm.h)}`, "--pk-px": "1px" } as CSSProperties
      }
    >
      <GridUnder grid={grid} spreadMm={spreadMm} />
      {paper !== undefined
        ? paper
        : texts.map((f) =>
            f.lines?.some((l) => l !== "") ? (
              <TextFrame
                key={f.id}
                frame={f}
                lines={f.lines}
                {...(f.textStyle === undefined ? {} : { textStyle: f.textStyle })}
                of={{
                  id: `paper-${master.letter}-${f.id}`,
                  ...(f.align === undefined ? {} : { align: f.align }),
                  ...(values === undefined ? {} : { values }),
                }}
              />
            ) : null,
          )}
      {numbers ? (
        <>
          <span className="pk-mp-chip" style={{ left: pct(mx), top: pct(yB) }}>
            #
          </span>
          <span className="pk-mp-chip" data-side="r" style={{ left: pct(1 - mx), top: pct(yB) }}>
            #
          </span>
        </>
      ) : null}
      <div className="pk-spread-gutter" />
    </div>
  )
}
