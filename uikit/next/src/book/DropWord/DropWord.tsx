import type { ReactNode } from "react"
import "./DropWord.css"

export interface DropWordProps {
  /** `table`: on the spread on the table and between spreads (12.5 px); `cell`: in a cell of the whole book (11 px). */
  size?: "table" | "cell"
  children: ReactNode
}

/** The one yellow word of a place that takes what the pointer carries (rd-book hand-off 4.3, Studio kit.css 1092–1093
 *  `.k-dropword`): `Add here` on a white page, `New spread` between two spreads, `Use master B` on a spread (rd-masters
 *  M5). */
export function DropWord({ size = "table", children }: DropWordProps) {
  return (
    <span className="pk-dropword" data-size={size}>
      {children}
    </span>
  )
}
