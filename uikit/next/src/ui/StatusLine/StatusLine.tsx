import type { ReactNode } from "react"
import { Button } from "react-aria-components"
import "./StatusLine.css"

export interface StatusLineProps {
  /** What happened; the thing done in `<b>` ("<b>Shuffled</b> pages 7–8"). */
  children: ReactNode
  /** One underlined word that answers it ("Undo"). */
  action?: {
    label: string
    onAction?: () => void
    /** A specimen's forced state of the action: `hover`, `focus`, `pressed`. */
    force?: string
  }
  className?: string
}

/** The line in the top bar that tells what the last command did (Studio kit.css .k-status): 13 / 500 `--ink-2`,
 *  the thing done in ink 600, the action ink 600 underlined (2 px under the pointer). */
export function StatusLine({ children, action, className }: StatusLineProps) {
  return (
    <p className={className ? `pk-status ${className}` : "pk-status"} role="status">
      {children}
      {action ? (
        <Button className="pk-status-act" onPress={action.onAction} data-force={action.force}>
          {action.label}
        </Button>
      ) : null}
    </p>
  )
}
