import type { ReactNode } from "react"
import { Button, Disclosure as AriaDisclosure, DisclosurePanel } from "react-aria-components"
import { Icon } from "../Icon/Icon"
import "./Disclosure.css"

export interface DisclosureProps {
  title: string
  /** Closed, it says what it holds: at the right, 11.5 `--ink-2` ("Pages and cover, crop marks"). */
  summary?: string
  children?: ReactNode
  defaultExpanded?: boolean
  isExpanded?: boolean
  onExpandedChange?: (expanded: boolean) => void
  isDisabled?: boolean
  /** The body's rows stand without gaps (rows that bring their own height, as the Adjust rows). */
  tight?: boolean
  /** A specimen's forced state of the head: `hover`, `focus`. */
  "data-force"?: string
}

/** A row that opens what it holds (hand-off 4.5, Studio kit.css .k-disc): 32 px between hairlines, an 11 px caret
 *  (right, down), 13.5 / 500; the body inset 19 px. Enter and Space toggle it. */
export function Disclosure({ title, summary, children, tight, "data-force": force, ...props }: DisclosureProps) {
  return (
    <AriaDisclosure {...props} className="pk-disc">
      {({ isExpanded }) => (
        <>
          <Button slot="trigger" className="pk-disc-h" data-force={force}>
            <Icon name={isExpanded ? "down" : "right"} />
            <span>{title}</span>
            {summary && !isExpanded ? <span className="pk-disc-sum">{summary}</span> : null}
          </Button>
          <DisclosurePanel className="pk-disc-b" data-tight={tight ? "" : undefined}>
            {children}
          </DisclosurePanel>
        </>
      )}
    </AriaDisclosure>
  )
}
