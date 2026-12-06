import type { ReactNode } from "react"
import "./ResultFoot.css"

/** The PDF card's button row (Studio kit.css `.k-foot`; Designer spec rd-finish 3): 14 under the block, buttons
 *  8 apart. At rest it holds `Save PDF`; the result's commands come with N5. */
export function ResultFoot({ children }: { children: ReactNode }) {
  return <div className="pk-out-foot">{children}</div>
}
