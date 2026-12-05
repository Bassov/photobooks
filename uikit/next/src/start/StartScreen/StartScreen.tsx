import type { ReactNode } from "react"
import "./StartScreen.css"

export interface StartScreenProps {
  /** The bar: `<StartBar />`. */
  bar: ReactNode
  /** What stands under the bar: the first run, the books. */
  children?: ReactNode
  /** `&still=1`: no transitions, no animations (the checks' starting state). */
  still?: boolean
  /** The root's accessible name. */
  label?: string
}

/** The Start screen (spec rd-start 3): the bar, then the rest. The root is the `start` container. */
export function StartScreen({ bar, children, still, label = "Start" }: StartScreenProps) {
  return (
    <section className="pk-start" aria-label={label} data-still={still ? "" : undefined}>
      {bar}
      <div className="pk-start-body">{children}</div>
    </section>
  )
}
