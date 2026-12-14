import { Button as AriaButton } from "react-aria-components"
import { Icon } from "../../ui/Icon/Icon"
import { NumRange } from "../../ui/NumRange/NumRange"
import { Tooltip, TooltipTrigger } from "../../ui/Tooltip/Tooltip"
import "../../ui/IconButton/IconButton.css"

const KINDS = {
  undo: { word: "Undo", keys: "Ctrl Z", aria: "Control+Z" },
  redo: { word: "Redo", keys: "Ctrl Shift Z", aria: "Control+Shift+Z" },
} as const

export interface HistoryButtonProps {
  kind: keyof typeof KINDS
  /** The step it takes back or again; null: nothing to undo or redo (the button is off). */
  step: string | null
  onPress?: (() => void) | undefined
}

/** Undo or Redo in the top bar (spec 4.3): `IconButton` 34 with the tooltip under it, 12 px, naming the step
 *  (`Undo Shuffle on pages 7–8` + `Ctrl Z`). Off: opacity .28, `aria-disabled`, still in the Tab order, its
 *  tooltip the plain word and the key, so the icon always has a name. */
export function HistoryButton({ kind, step, onPress }: HistoryButtonProps) {
  const k = KINDS[kind]
  const off = step === null
  return (
    <TooltipTrigger>
      <AriaButton
        className="pk-iconbtn"
        data-size={34}
        aria-label={k.word}
        aria-keyshortcuts={k.aria}
        {...(off && { "aria-disabled": "true" as const })}
        {...(off || !onPress ? {} : { onPress })}
      >
        <Icon name={kind} />
      </AriaButton>
      <Tooltip label={off ? k.word : <NumRange>{`${k.word} ${step}`}</NumRange>} keys={k.keys} placement="bottom" offset={12} />
    </TooltipTrigger>
  )
}
