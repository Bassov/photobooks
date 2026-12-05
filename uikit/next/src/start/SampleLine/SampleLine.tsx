import type { ReactNode } from "react"
import "./SampleLine.css"

export interface SampleLineProps {
  /** The link, then the words after it. */
  children?: ReactNode
  /** In line with `<Steps one>`: no indent. */
  flush?: boolean
}

/** The line under the steps (spec rd-start 3): `Try the sample trip` and what it is. */
export function SampleLine({ children, flush }: SampleLineProps) {
  return (
    <p className="pk-sample" data-flush={flush ? "" : undefined}>
      {children}
    </p>
  )
}
