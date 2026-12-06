import type { ReactNode } from "react"
import "./BookGrid.css"

/** The books (spec rd-start 3 `BookGrid`, Studio `.k-shelf`): a list; columns of at least 213 (5 of
 *  220.8 at 1440), gaps 32 / 46; the covers stand on one line. */
export function BookGrid({ children }: { children: ReactNode }) {
  return (
    <div className="pk-bookgrid" role="list" aria-label="Your books">
      {children}
    </div>
  )
}
