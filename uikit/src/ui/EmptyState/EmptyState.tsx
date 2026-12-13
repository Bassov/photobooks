import type { ReactNode } from "react"
import "./EmptyState.css"

export interface EmptyStateProps {
  /** One line, 16 / 600: what is not here ("No book matches “tyrol 2019”"). */
  title: ReactNode
  /** One line, 13.5 `--ink-2`: what to do about it. */
  text?: ReactNode
  /** One `Link` or `Button`. */
  action?: ReactNode
  className?: string
}

/** Nothing to show: words and one way on, no picture (Studio kit.css `.k-none`, hand-off 4.5). */
export function EmptyState({ title, text, action, className }: EmptyStateProps) {
  return (
    <div className={className ? `pk-empty ${className}` : "pk-empty"}>
      <p className="pk-empty-title">{title}</p>
      {text === undefined ? null : <p className="pk-empty-text">{text}</p>}
      {action === undefined ? null : <div className="pk-empty-action">{action}</div>}
    </div>
  )
}
