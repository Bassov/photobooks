import type { ReactNode } from "react"
import { Icon } from "../../ui/Icon/Icon"
import { Link } from "../../ui/Link/Link"
import { CutText } from "../CutText/CutText"
import "./SetupSteps.css"

/** `now`: open, its body under the title; `done`: one line with its result (and `Change` while it can still be
 *  changed); `later`: to come, faint. */
export type SetupStepState = "now" | "done" | "later"

export interface SetupStepProps {
  n: number
  title: string
  state: SetupStepState
  /** What the step that is done came to (`done` only): at the right, one line, cut with an ellipsis. */
  result?: string
  /** `Change` after the result (`done` only), and whether it is off for now. */
  onChange?: () => void
  changeOff?: boolean
  changeLabel?: string
  /** The open step's parts, 12 apart. */
  children?: ReactNode
}

/** A step of setting something up (Designer spec rd-settings 3; Studio kit.css `.k-sstep`, kit.js `sstep`): a row
 *  between hairlines, 22 for the number (600 13.5) or the tick (14), 10 px, the title (600 14 / 20), padding 12 0 13
 *  (46 closed). The open one is `aria-current="step"`, its body 6 under the title; one that is done reads as
 *  `Done: <title>, <result>`. */
export function SetupStep({ n, title, state, result, onChange, changeOff, changeLabel = "Change", children }: SetupStepProps) {
  const done = state === "done"
  return (
    <li className="pk-set-step" data-state={state} aria-current={state === "now" ? "step" : undefined}>
      <i className="pk-set-step-n" aria-hidden="true">
        {done ? <Icon name="tick" /> : n}
      </i>
      <div className="pk-set-step-h">
        <b className="pk-set-step-t">
          {done ? <span className="pk-set-said">Done: </span> : null}
          {title}
          {done && result ? <span className="pk-set-said">, </span> : null}
        </b>
        {done && result ? <CutText text={result} className="pk-set-step-r" /> : null}
        {done && onChange ? (
          <Link className="pk-set-step-change" isDisabled={changeOff === true} onPress={onChange}>
            {changeLabel}
          </Link>
        ) : null}
      </div>
      {state === "now" && children ? <div className="pk-set-step-b">{children}</div> : null}
    </li>
  )
}

/** The steps (Designer spec rd-settings 3, 4.4 ARIA; hand-off 4.5): an `<ol>` named for what they set up, one
 *  hairline under the last step. */
export function SetupSteps({ label, children }: { label: string; children: ReactNode }) {
  return (
    <ol className="pk-set-steps" aria-label={label}>
      {children}
    </ol>
  )
}
