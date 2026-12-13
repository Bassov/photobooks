import type { ReactNode } from "react"
import { Icon } from "../../ui/Icon/Icon"
import "./FailBlock.css"

export interface FailBlockProps {
  /** What did not happen (`The PDF was not saved`). */
  head: string
  /** The reason and what to do. */
  reason: ReactNode
  /** The holder's own place (a margin), if any. */
  className?: string
}

/** A failure (Studio kit.css `.k-fail`, `.k-fail-h`; hand-off rd-finish 4.4; Designer spec rd-finish 3): the 14 px
 *  triangle 2 px down, 10 px, what did not happen 13.5 / 600 / 18, 3 px, the reason 12.5 / 1.45 `--ink-2`. 10 under
 *  a card's title. Head and reason are one `role="alert"`, said once when it comes. Standalone: Book settings
 *  reuses it. */
export function FailBlock({ head, reason, className }: FailBlockProps) {
  return (
    <div className={className ? `pk-fail ${className}` : "pk-fail"} role="alert">
      <Icon name="tri" />
      <p className="pk-fail-h">{head}</p>
      <p className="pk-fail-r">{reason}</p>
    </div>
  )
}
