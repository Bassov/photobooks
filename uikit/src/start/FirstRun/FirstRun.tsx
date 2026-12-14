import type { ReactNode } from "react"
import { EmptyBook, type LoosePrint } from "../EmptyBook/EmptyBook"
import "./FirstRun.css"

export interface FirstRunProps {
  /** The left page's heading: the page's only `h1`. */
  headline: ReactNode
  /** The line under it. */
  line: ReactNode
  /** The right page: `<Steps>` and a `<SampleLine>`. */
  children?: ReactNode
  /** The line under the book. */
  facts: ReactNode
  /** A folder is carried over the window (the book rises). */
  lifted?: boolean
  /** The loose prints around the book; absent: none (No photos). */
  prints?: readonly LoosePrint[] | undefined
}

const NO_PRINTS: readonly LoosePrint[] = []

/** The first run (spec rd-start 3): the empty book is the screen. The left page says what Polka does, the
 *  right page is the way in, the facts stand under the book. The words come first in the DOM, so the focus
 *  goes from the bar to the right page; the book has nothing to focus. */
export function FirstRun({ headline, line, children, facts, lifted, prints = NO_PRINTS }: FirstRunProps) {
  return (
    <div className="pk-arrive">
      <div className="pk-arrive-copy">
        <div className="pk-arrive-say">
          <h1>{headline}</h1>
          <p className="pk-arrive-sub">{line}</p>
        </div>
        <div className="pk-arrive-do">{children}</div>
      </div>
      <EmptyBook prints={prints} lifted={lifted} />
      <p className="pk-arrive-facts">{facts}</p>
    </div>
  )
}
