import { type CSSProperties, type ReactNode, useId } from "react"
import { ProgressBar } from "react-aria-components"
import { Icon } from "../Icon/Icon"
import { Link } from "../Link/Link"
import { Spinner } from "../Spinner/Spinner"
import "./ProgressRow.css"

/** `run` a known share done · `wait` length unknown (a piece runs) · `done` a tick, no line · `fail` a triangle,
 *  the line stopped in ink 38 %, "Try again". */
export type ProgressState = "run" | "wait" | "done" | "fail"

export interface ProgressRowProps {
  state?: ProgressState
  /** What is happening ("Reading photos"), or what came of it. */
  label: string
  /** Share done, 0–100 (`run`, and where `fail` stopped). */
  value?: number
  /** At the right: "23 of 38"; when done, the facts ("26 pages, 48 MB"). */
  count?: string
  /** The file in hand, in mono. */
  file?: string
  /** A failed row's way on ("Try again"): a link at the right. */
  action?: { label: string; onAction?: () => void }
}

/** A progress row (hand-off 4.5, Studio kit.css .k-prog): label 12.5 / 500, the count at the right, the file in
 *  mono; a 3 px line, ink on ink 12 %. The line is the `progressbar`, named by the label. */
export function ProgressRow({ state = "run", label, value = 0, count, file, action }: ProgressRowProps) {
  const id = useId()
  return (
    <div className="pk-prog" data-state={state}>
      <div className="pk-prog-h">
        {state === "done" ? <Icon name="tick" /> : state === "fail" ? <Icon name="tri" /> : null}
        <span id={id}>{label}</span>
        {file ? <code>{file}</code> : null}
        {state === "fail" && action ? (
          <Link {...(action.onAction !== undefined && { onPress: action.onAction })}>{action.label}</Link>
        ) : count ? (
          <span className="pk-prog-count">{count}</span>
        ) : null}
      </div>
      {state === "done" ? null : (
        <ProgressBar
          className="pk-prog-t"
          aria-labelledby={id}
          value={value}
          isIndeterminate={state === "wait"}
          style={{ "--v": `${Math.max(0, Math.min(100, value))}%` } as CSSProperties}
        />
      )}
    </div>
  )
}

/** A wait without a line: the 12 px ring and what is being waited for (Studio kit.css .k-wait). */
export function Busy({ children }: { children: ReactNode }) {
  return (
    <span className="pk-busy" role="status">
      <Spinner />
      <span>{children}</span>
    </span>
  )
}
