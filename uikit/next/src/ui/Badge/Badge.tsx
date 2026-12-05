import type { ReactNode } from "react"
import { Icon } from "../Icon/Icon"
import "./Badge.css"

export type BadgeMark = "tick" | "dot" | "triangle"

export interface BadgeProps {
  children: ReactNode
  /** A state is told by a mark, never by a colour: `tick` done, `dot` changed, `triangle` needs a look. */
  mark?: BadgeMark
  /** `--ink-2` words (a draft). */
  quiet?: boolean
  /** No ground, a 1 px ink 26 % outline (where it comes from). */
  outlined?: boolean
}

/** A fact in a chip (hand-off 4.5, Studio kit.css .k-bdg): 20 tall, padding 7, radius 4, 11.5 / 500, ground
 *  `--fill`; the mark 11 px. */
export function Badge({ children, mark, quiet, outlined }: BadgeProps) {
  return (
    <span className="pk-bdg" data-quiet={quiet ? "" : undefined} data-outlined={outlined ? "" : undefined}>
      {mark === "dot" ? (
        <i className="pk-bdg-dot" aria-hidden="true" />
      ) : mark ? (
        <Icon name={mark === "tick" ? "tick" : "tri"} />
      ) : null}
      <span>{children}</span>
    </span>
  )
}

/** A layout master's letter (Studio kit.css .k-mtag): 18 tall, at least 20 wide, mono 11 / 500, an ink 26 %
 *  outline on surface; `none` = no master, a hairline. */
export function MasterTag({ children, none }: { children: string; none?: boolean }) {
  return (
    <span className="pk-mtag" data-none={none ? "" : undefined}>
      {children}
    </span>
  )
}
