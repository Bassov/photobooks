import type { ReactNode } from "react"
import { Icon } from "../../ui/Icon/Icon"
import "./Steps.css"

export interface StepsProps {
  /** One step alone: no number column (the browser screen, "Folder not found"). */
  one?: boolean
  children?: ReactNode
}

/** The right page's list of steps (spec rd-start 3). */
export function Steps({ one, children }: StepsProps) {
  return (
    <div className="pk-steps" data-one={one ? "" : undefined}>
      {children}
    </div>
  )
}

export type StepState = "now" | "later" | "done"

export interface StepProps {
  /** The number in the left column; a done step shows the tick instead. */
  n: number
  state?: StepState
  /** The step's title: an `h2` under the page's `h1`. */
  title: ReactNode
  /** The line under the title. */
  text?: ReactNode
  /** What to press: the yellow `Button form="main"`, 12 px under the text. */
  children?: ReactNode
}

/** One step: `now` carries the button; `later` is faint (.42); `done` shows the tick. */
export function Step({ n, state = "now", title, text, children }: StepProps) {
  return (
    <div className="pk-stp" data-state={state}>
      <i className="pk-stp-n">{state === "done" ? <Icon name="check" /> : n}</i>
      <div className="pk-stp-body">
        <h2 className="pk-stp-t">{title}</h2>
        {text ? <p className="pk-stp-text">{text}</p> : null}
        {children}
      </div>
    </div>
  )
}

/** A done step's line: a value and the link that changes it (`Pictures / Polka` `Change`). */
export function StepLine({ children }: { children?: ReactNode }) {
  return <p className="pk-stp-text pk-stp-line">{children}</p>
}
