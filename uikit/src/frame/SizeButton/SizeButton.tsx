import { useContext, useRef } from "react"
import { Button as AriaButton, DialogTrigger } from "react-aria-components"
import { Icon } from "../../ui/Icon/Icon"
import { Tooltip, TooltipTrigger } from "../../ui/Tooltip/Tooltip"
import { SizePopoverContext } from "./sizePopover"
import "./SizeButton.css"

export interface SizeButtonProps {
  /** The page size ("28 × 21 cm"). */
  size: string
  /** The pages ("26 pages"); none while the book is made and its pages are not planned yet (rd-book 4.1). */
  pages?: string
  onPress?: () => void
  /** The tooltip; under 1100 the button says the size alone and its tooltip the rest (spec 4.3). */
  tip?: string
}

/** The book's size and pages after the title (Studio kit.css `.k-size`): it opens Book settings. With a
 *  `SizePopoverContext` it is that popover's trigger (rd-cover C11): React Aria gives it `aria-expanded`, Esc or a
 *  click outside closes the popover and focus comes back here. */
export function SizeButton({ size, pages, onPress, tip = "Book settings" }: SizeButtonProps) {
  const pop = useContext(SizePopoverContext)
  const ref = useRef<HTMLButtonElement>(null)
  const button = (
    <TooltipTrigger>
      <AriaButton ref={ref} className="pk-size" aria-haspopup="dialog" onPress={onPress}>
        <span className="pk-size-parts">
          <span>{pop?.size ?? size}</span>
          {pages ? <span>{pages}</span> : null}
        </span>
        <Icon name="down" />
      </AriaButton>
      <Tooltip label={tip} placement="bottom" offset={12} />
    </TooltipTrigger>
  )
  if (!pop) return button
  return (
    <DialogTrigger
      defaultOpen={pop.defaultOpen}
      onOpenChange={(open) => {
        // Esc or a click outside: the focus comes back here (spec 4.7), also when a scenario started it open and
        // React Aria has no earlier focus to give back
        if (!open)
          requestAnimationFrame(() => {
            ref.current?.focus()
          })
      }}
    >
      {button}
      {pop.popover}
    </DialogTrigger>
  )
}
