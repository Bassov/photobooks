import type { ReactNode } from "react"
import "./WaysOut.css"

/** Several ways out (spec rd-start 3; Studio kit.css `.k-tips`): rows between hairlines, no bullets, no bold
 *  first words. */
export function WaysOut({ rows }: { rows: readonly ReactNode[] }) {
  return (
    <ul className="pk-tips">
      {rows.map((row, i) => (
        // the rows are fixed text: their place is their identity
        <li key={i}>{row}</li>
      ))}
    </ul>
  )
}
