import type { ReactNode } from "react"
import { Icon, type IconName } from "../../ui/Icon/Icon"
import "./ReadRows.css"

/** Values that are read, not typed (spec 3; Studio kit.css `.k-facts`): a `<dl>`, rows 28, 2 apart. */
export function ReadRows({ children }: { children: ReactNode }) {
  return <dl className="pk-set-facts">{children}</dl>
}

/** One read row: the label in 150, 8 px, the value where the field would be. With a line `under` the value the row
 *  aligns to the top (41.98 with one line). */
export function ReadRow({ label, under, children }: { label: string; under?: ReactNode; children: ReactNode }) {
  return (
    <div className="pk-set-fact" data-under={under ? "" : undefined}>
      <dt>{label}</dt>
      <dd>
        {children}
        {under ? <p className="pk-set-fact-line">{under}</p> : null}
      </dd>
    </div>
  )
}

/** A read value (Studio `.k-factv`): 13 ink (`quiet`: `--ink-2`), an icon 14 before it with its hidden word. */
export function ReadValue({
  icon,
  said,
  quiet = false,
  children,
}: {
  icon?: IconName
  /** The icon's words for a screen reader (`Fine:`, `To look at:`). */
  said?: string
  quiet?: boolean
  children: ReactNode
}) {
  return (
    <span className="pk-set-value" data-quiet={quiet || undefined}>
      {icon ? <Icon name={icon} /> : null}
      {said ? <span className="pk-set-said">{said} </span> : null}
      <span>{children}</span>
    </span>
  )
}
