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
  pct?: number
  /** The tooltip while `run` or `warn`: the run's sentence, or what did not happen. */
  tip?: string
  onPress?: () => void
}

/** The top bar's Finish button (Designer spec rd-finish 4.5; Studio kit.js `finishButton`, kit.css `.k-finrun`,
 *  `.k-finwarn`): the main button in every state. Running it keeps its 69 px with the ring and the number; it still
 *  takes presses (a press opens the sheet). Its tooltip stands under it, 12 px away, right edges together. */
export function FinishButton({ state, pct = 0, tip, onPress }: FinishProps) {
  const button = (
    <Button
      form="main"
      className="pk-topbar-finish"
      data-state={state}
      isDisabled={state === "off"}
      onPress={onPress}
      aria-label={tip ? `Finish. ${tip}` : undefined}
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
  if (!tip || (state !== "run" && state !== "warn")) return button
  return (
    <TooltipTrigger>
      {button}
      <Tooltip label={tip} placement="bottom end" offset={12} containerPadding={12} />
    </TooltipTrigger>
  )
}
