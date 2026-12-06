import type { ReactNode } from "react"
import "./FormFoot.css"

/** The foot of a hosting form (Designer spec rd-settings 3; Studio kit.css `.k-sfoot`): what happens to what was
 *  typed at the left (12 `--ink-2`), the buttons at the right; 14 under the rows, 12 under a fail block. */
export function FormFoot({ note, children }: { note?: string; children: ReactNode }) {
  return (
    <div className="pk-set-foot">
      <p>{note}</p>
      {children}
    </div>
  )
}
