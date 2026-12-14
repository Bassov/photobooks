import { Button } from "../../ui/Button/Button"
import { Icon } from "../../ui/Icon/Icon"
import { Spinner } from "../../ui/Spinner/Spinner"
import { Tooltip, TooltipTrigger } from "../../ui/Tooltip/Tooltip"
import "./FinishButton.css"

/** `rest`: the word. `off`: while the book is made. `run`: a run goes on with the sheet closed (the number in place
 *  of the word). `warn`: a run failed with the sheet closed and nobody has opened it since (the triangle). */
export type FinishState = "rest" | "off" | "run" | "warn"

export interface FinishProps {
  state: FinishState
  /** The percent shown while `run`. */
  pct?: number | undefined
  /** The tooltip while `run` or `warn`: the run's sentence, or what did not happen; while `off`: why it is off
   *  (rd-book 4.10, the book's photo folder withheld). */
  tip?: string | undefined
  onPress?: (() => void) | undefined
}

/** The top bar's Finish button (Designer spec rd-finish 4.5; Studio kit.js `finishButton`, kit.css `.k-finrun`,
 *  `.k-finwarn`): the main button in every state. Running it keeps its 69 px with the ring and the number; it still
 *  takes presses (a press opens the sheet). Its tooltip stands under it, 12 px away, right edges together. Off with
 *  a tip (rd-book 4.10): `--yellow-off`, still in the Tab order (`aria-disabled`) so the tooltip can say why, and a
 *  press does nothing; off without one (the making) is plainly disabled. */
export function FinishButton({ state, pct = 0, tip, onPress }: FinishProps) {
  const offWithTip = state === "off" && tip !== undefined
  const button = (
    <Button
      form="main"
      className="pk-topbar-finish"
      data-state={state}
      isDisabled={state === "off" && !offWithTip}
      {...(offWithTip && { "aria-disabled": "true" as const })}
      {...(offWithTip || !onPress ? {} : { onPress })}
      {...(tip && { "aria-label": `Finish. ${tip}` })}
    >
      {state === "run" ? (
        <>
          <Spinner />
          <span className="pk-topbar-finish-pct">{`${String(pct)} %`}</span>
        </>
      ) : (
        <>
          {state === "warn" ? <Icon name="tri" className="pk-topbar-finish-tri" /> : null}
          Finish
        </>
      )}
    </Button>
  )
  if (!tip || state === "rest") return button
  return (
    <TooltipTrigger>
      {button}
      <Tooltip label={tip} placement="bottom end" offset={12} containerPadding={12} />
    </TooltipTrigger>
  )
}
