import type { ReactNode } from "react"
import "./BookGrid.css"

export { type BookGridMotion, useBookGridMotion } from "./motion"

export interface BookGridProps {
  children: ReactNode
  /** The library folder is being read: the places stand in it (spec 4.2 "Reading the folder"). */
  busy?: boolean
  /** The books have just been read: they fade in together over `--t-move`. */
  arriving?: boolean
  /** The fade-in has ended (a book added later does not fade in). */
  onArrived?: () => void
}

/** The books (spec rd-start 3 `BookGrid`, Studio `.k-shelf`): a list; columns of at least 213 (5 of
 *  220.8 at 1440), gaps 32 / 46 (16 / 36 under 720); the covers stand on one line. */
export function BookGrid({ children, busy, arriving, onArrived }: BookGridProps) {
  return (
    <div
      className="pk-bookgrid"
      role="list"
      aria-label="Your books"
      aria-busy={busy ? true : undefined}
      data-arriving={arriving ? "" : undefined}
      onAnimationEnd={(e) => {
        if (arriving && e.animationName === "pk-books-in") onArrived?.()
      }}
    >
      {children}
    </div>
  )
}
