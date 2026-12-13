import type { ReactNode } from "react"
import { Button, Disclosure, DisclosurePanel, Heading } from "react-aria-components"
import { Icon } from "../Icon/Icon"
import "./Section.css"

export interface SectionProps {
  title: string
  /** At the right of the head, 12 mono `--ink-2` ("The grid's margins and gutter"). */
  aside?: string
  children?: ReactNode
  /** The head opens and closes the body (a caret at its right end; Enter and Space). Default: it stands open. */
  collapsible?: boolean
  defaultExpanded?: boolean
  isExpanded?: boolean
  onExpandedChange?: (expanded: boolean) => void
  isDisabled?: boolean
  /** A specimen's forced state of a collapsible head: `hover`, `focus`. */
  "data-force"?: string
}

/** A titled part of a panel or sheet (Studio kit.css .k-sec): a hairline above, 16 px in; the head 34 tall,
 *  13 / 600; the body a grid, 8 apart, 14 under it. */
export function Section({ title, aside, children, collapsible, "data-force": force, ...props }: SectionProps) {
  const head = (
    <>
      <span>{title}</span>
      {aside ? <span className="pk-sec-aside">{aside}</span> : null}
    </>
  )
  if (!collapsible) {
    return (
      <section className="pk-sec">
        <h3 className="pk-sec-h">{head}</h3>
        <div className="pk-sec-b">{children}</div>
      </section>
    )
  }
  return (
    <Disclosure {...props} defaultExpanded={props.defaultExpanded ?? true} className="pk-sec">
      {({ isExpanded }) => (
        <>
          <Heading level={3} className="pk-sec-hd">
            <Button slot="trigger" className="pk-sec-h" data-force={force}>
              {head}
              <Icon name={isExpanded ? "down" : "right"} className="pk-sec-caret" />
            </Button>
          </Heading>
          <DisclosurePanel className="pk-sec-b">{children}</DisclosurePanel>
        </>
      )}
    </Disclosure>
  )
}
