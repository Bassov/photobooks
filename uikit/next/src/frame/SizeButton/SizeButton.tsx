import { Button as AriaButton } from "react-aria-components"
import { Icon } from "../../ui/Icon/Icon"
import { Tooltip, TooltipTrigger } from "../../ui/Tooltip/Tooltip"
import "./SizeButton.css"

export interface SizeButtonProps {
  /** The page size ("28 × 21 cm"). */
  size: string
  /** The pages ("26 pages"). */
  pages: string
  onPress?: () => void
  /** The tooltip; under 1100 the button says the size alone and its tooltip the rest (spec 4.3). */
  tip?: string
}

/** The book's size and pages after the title (Studio kit.css `.k-size`): it opens Book settings
 *  (stage `rd-settings`). */
export function SizeButton({ size, pages, onPress, tip = "Book settings" }: SizeButtonProps) {
  return (
    <TooltipTrigger>
      <AriaButton className="pk-size" aria-haspopup="dialog" onPress={onPress}>
        <span className="pk-size-parts">
          <span>{size}</span>
          <span>{pages}</span>
        </span>
        <Icon name="down" />
      </AriaButton>
      <Tooltip label={tip} placement="bottom" offset={12} />
    </TooltipTrigger>
  )
}
