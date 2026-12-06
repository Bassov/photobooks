import type { ReactNode } from "react"
import "./ResultFoot.css"

/** A stack card's button row (Studio kit.css `.k-foot`; Designer spec rd-finish 3): 14 under the block, buttons
 *  8 apart. The PDF card's: `Save PDF` (93), busy `Saving PDF…` (132), `Open pages` (106) `Open cover` (105),
 *  `Open PDF` (94), `Try again` (91). It keeps its place in the card through the states. */
export function ResultFoot({ children }: { children: ReactNode }) {
  return <div className="pk-out-foot">{children}</div>
}
