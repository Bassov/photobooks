import { Button } from "react-aria-components"
import { Icon } from "../../ui/Icon/Icon"
import { Tooltip, TooltipTrigger } from "../../ui/Tooltip/Tooltip"
import "./TileCross.css"

/** The cross's words: its name for assistive tech and its tooltip (hand-off 4.9). */
export const REMOVE_FROM_BOOK = "Remove from the book"

/** The key that does the same (hand-off 4.9). */
export const REMOVE_KEY = "Del"

export interface TileCrossProps {
  onRemove: () => void
  /** The tooltip stands from the start (a scenario's still, Studio `33` row 2). */
  tipOpen?: boolean
}

/** The cross at the top right of the tray tile under the pointer (Studio `.k-tilex`, `33` row 2): 18 × 18, 3 px
 *  in, ink at 78 % and ink under the pointer, the 10 px cross in `--on-ink`; its tooltip names the key. A pointer's
 *  way only (the keyboard's is Del), so it takes no Tab stop and no focus; its press stays its own, so the tile
 *  under it is neither picked nor carried. */
export function TileCross({ onRemove, tipOpen }: TileCrossProps) {
  return (
    <TooltipTrigger defaultOpen={tipOpen}>
      <Button
        className="pk-tilex"
        aria-label={REMOVE_FROM_BOOK}
        excludeFromTabOrder
        preventFocusOnPress
        onPress={onRemove}
      >
        <Icon name="x" />
      </Button>
      <Tooltip label={REMOVE_FROM_BOOK} keys={REMOVE_KEY} />
    </TooltipTrigger>
  )
}
