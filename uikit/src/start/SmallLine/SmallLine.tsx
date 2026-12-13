import type { ReactNode } from "react"
import "./SmallLine.css"

/** The small line under a step's buttons (spec rd-start 3; Studio kit.css `.k-also`). */
export function SmallLine({ children }: { children?: ReactNode }) {
  return <p className="pk-also">{children}</p>
}
