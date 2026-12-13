import type { ReactNode } from "react"
import { Icon, type IconName } from "../../ui/Icon/Icon"
import { Skeleton } from "../../ui/Skeleton/Skeleton"
import "./ReadRows.css"

/** Values that are read, not typed (spec 3; Studio kit.css `.k-facts`): a `<dl>`, rows 28, 2 apart. */
export function ReadRows({ children }: { children: ReactNode }) {
  return <dl className="pk-set-facts">{children}</dl>
}

/** One read row: the label in 150, 8 px, the value where the field would be. With a line `under` the value
 *  (41.98 with one line) or a `command` under it (53.19, Studio `.k-cmds`) the row aligns to the top. */
export function ReadRow({
  label,
  under,
  command,
  children,
}: {
  label: string
  under?: ReactNode
  command?: ReactNode
  children: ReactNode
}) {
  return (
    <div className="pk-set-fact" data-under={under || command ? "" : undefined}>
      <dt>{label}</dt>
      <dd>
        {children}
        {under ? <p className="pk-set-fact-line">{under}</p> : null}
        {command ? <div className="pk-set-cmds">{command}</div> : null}
      </dd>
    </div>
  )
}

/** A read value (Studio `.k-factv`): 13 ink (`quiet`: `--ink-2`), an icon 14 before it with its hidden word.
 *  `arrived`: the value came after its skeleton and fades in over `--t-move` (spec 4.3). */
export function ReadValue({
  icon,
  said,
  quiet = false,
  arrived = false,
  children,
}: {
  icon?: IconName
  /** The icon's words for a screen reader (`Fine:`, `To look at:`). */
  said?: string
  quiet?: boolean
  arrived?: boolean
  children: ReactNode
}) {
  return (
    <span className="pk-set-value" data-quiet={quiet || undefined} data-arrived={arrived || undefined}>
      {icon ? <Icon name={icon} /> : null}
      {said ? <span className="pk-set-said">{said} </span> : null}
      <span>{children}</span>
    </span>
  )
}

/** A value not yet known (spec 4.3): a skeleton line in its place, the hidden words that it is being read. */
export function ReadPending({ width, said }: { width: number; said: string }) {
  return (
    <span className="pk-set-value" aria-busy="true">
      <Skeleton line width={width} />
      <span className="pk-set-said">{said}</span>
    </span>
  )
}
