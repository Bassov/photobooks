import { Button as AriaButton } from "react-aria-components"
import { Tooltip, TooltipTrigger } from "../../ui/Tooltip/Tooltip"
import "./BookTitle.css"

export interface BookTitleProps {
  value: string
  /** Renaming in place comes with item R2; until then the button only shows the title. */
  onRename?: (title: string) => void
}

/** The book's title in the top bar (Studio editor.css `.title`, kit.css `.bar-l.is-fit > .title`): a button
 *  that gives way first (ellipsis, never under 56 px). */
export function BookTitle({ value }: BookTitleProps) {
  return (
    <TooltipTrigger>
      <AriaButton className="pk-title">{value}</AriaButton>
      <Tooltip label="Rename" placement="bottom" offset={12} />
    </TooltipTrigger>
  )
}
