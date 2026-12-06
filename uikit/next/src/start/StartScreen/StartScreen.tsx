import type { CSSProperties, ReactNode } from "react"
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
  /** A narrower window (a scenario's `root`, spec 5): the root at this size in px, centred at the top of
   *  its place, its edge drawn. Absent: the root fills its place. */
  size?: { w: number; h: number }
}

/** The Start screen (spec rd-start 3): the bar, then the rest. The root is the `start` container. */
export function StartScreen({ bar, children, still, label = "Start", size }: StartScreenProps) {
  const style: CSSProperties | undefined = size ? { width: size.w, height: size.h } : undefined
  return (
    <section
      className="pk-start"
      aria-label={label}
      data-still={still ? "" : undefined}
      data-sized={size ? "" : undefined}
      style={style}
    >
      {bar}
      <div className="pk-start-body">{children}</div>
    </section>
  )
}
