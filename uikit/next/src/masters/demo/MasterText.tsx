import type { CSSProperties } from "react"
import type { DesignFrame } from "../../design/demo/spreads"
import { liveValues } from "../../design/demo/typing"
import { MasterTag } from "../../design/MasterItem/MasterItem"
import { TextFrame } from "../../design/TextFrame/TextFrame"
import { SAMPLE_BOOK } from "../../frame/demo/sampleBook"
import "./MasterText.css"

const pct = (f: number) => `${(f * 100).toFixed(4)}%`
const WHOLE = { x: 0, y: 0, w: 1, h: 1 }

export interface MasterTextProps {
  /** The master's text: its box (fractions of the spread), lines, type and alignment, as its master sets it. */
  frame: DesignFrame
  /** The master's letter: the tag beside it. */
  master: string
  /** The spread's pages: what its live parts say there. */
  pages: string
}

/** A master's text on a spread with no item of the spread's own (rd-masters M243: B's `Chapter title` on a spread
 *  that takes B): in the master's type at the master's place, behind the photographs, its dashed outline and its
 *  tag as a master's item has them. Drawn only: it answers nothing. */
export function MasterText({ frame, master, pages }: MasterTextProps) {
  const box: CSSProperties = { left: pct(frame.x), top: pct(frame.y), width: pct(frame.w), height: pct(frame.h) }
  return (
    <div className="pk-master-text" data-item={frame.id} data-master={master} style={box}>
      <TextFrame
        frame={WHOLE}
        lines={frame.lines}
        textStyle={frame.textStyle}
        of={{
          id: `spread-${master}-${frame.id}`,
          align: frame.align,
          values: liveValues(undefined, SAMPLE_BOOK.title, pages),
        }}
      />
      <MasterTag text={master} />
    </div>
  )
}
