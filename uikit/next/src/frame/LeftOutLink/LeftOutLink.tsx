import type { Ref } from "react"
import { Button as AriaButton, type ButtonProps as AriaButtonProps } from "react-aria-components"
import { Icon } from "../../ui/Icon/Icon"
import "../../ui/Link/Link.css"
import "./LeftOutLink.css"

export interface LeftOutLinkProps extends Omit<AriaButtonProps, "children" | "className" | "style"> {
  ref?: Ref<HTMLButtonElement>
  /** `3 not added`, `2 missing`. */
  children: string
}

/** A link in the tray's first line that needs a look (Studio kit.css `.k-qlink.is-ink`, hand-off 4.2): 11.5 / 500
 *  ink, the 12 px filled triangle before it, underlined; the underline in ink while its list is open. Inside a
 *  `DialogTrigger` React Aria gives it `aria-haspopup` and `aria-expanded`. */
export function LeftOutLink({ children, ...props }: LeftOutLinkProps) {
  return (
    <AriaButton {...props} aria-haspopup="dialog" className="pk-link pk-leftout-link">
      <Icon name="tri" />
      <span>{children}</span>
    </AriaButton>
  )
}
