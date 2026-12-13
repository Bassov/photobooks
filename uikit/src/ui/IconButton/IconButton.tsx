import { Button as AriaButton, type ButtonProps as AriaButtonProps } from "react-aria-components"
import { Icon, type IconName } from "../Icon/Icon"
import { Tooltip, TooltipTrigger } from "../Tooltip/Tooltip"
import "./IconButton.css"

export interface IconButtonProps extends Omit<AriaButtonProps, "children" | "className" | "style" | "aria-label"> {
  icon: IconName
  /** The word: the button's `aria-label` and its tooltip's text (spec 3). */
  label: string
  /** The key shown in the tooltip ("Shift S"). */
  keys?: string
  /** 34 in the top bar, 32 in the bar under the spread, 28 in a card's head (radius `--r-sm`). */
  size?: 34 | 32 | 28
  /** A specimen's forced state: `hover`, `focus`, `pressed`, `open`. */
  "data-force"?: string
}

/** An icon alone; the word comes on hover (tooltip built in). */
export function IconButton({ icon, label, keys, size = 34, ...props }: IconButtonProps) {
  return (
    <TooltipTrigger>
      <AriaButton {...props} aria-label={label} className="pk-iconbtn" data-size={size}>
        <Icon name={icon} />
      </AriaButton>
      <Tooltip label={label} keys={keys} />
    </TooltipTrigger>
  )
}
