import type { ReactNode } from "react"
import "./StatusLine.css"

export interface StatusLineProps {
  /** What the gesture in hand is doing; the live value in `<b>` ("Vertical guide at <b>62.6 mm</b> on the left
   *  page"). */
  children: ReactNode
  className?: string
}

/** The status line (Studio kit.css .k-stat; hand-off rd-frame 4.1): the gesture or tool in hand, or a note that
 *  changes nothing in the book. It never has a button: Undo lives in a toast. 28 tall, `--surface`, a hairline and
 *  the contact shadow, 12.5 / 500 `--ink-2`, the live value 600 ink; one line. The table places it. */
export function StatusLine({ children, className }: StatusLineProps) {
  return (
    <p className={className ? `pk-status ${className}` : "pk-status"} role="status" aria-live="polite">
      {children}
    </p>
  )
}
