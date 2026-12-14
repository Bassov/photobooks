import { Button } from "../../ui/Button/Button"
import { Icon } from "../../ui/Icon/Icon"
import { Tooltip, TooltipTrigger } from "../../ui/Tooltip/Tooltip"
import "./BackButton.css"

export interface BackButtonProps {
  /** Where it leads: `books` from the whole book, `book` (the whole book) from a spread. */
  to: "books" | "book"
  onPress?: (() => void) | undefined
  /** Under 900 the button is its arrow alone (CSS) and the word is its tooltip (spec 4.3, 4.4). */
  short?: boolean | undefined
  /** The word, where a page names the way back its own way (Settings from the editor: `Back to the book`,
   *  rd-settings hand-off 4.1); else `Books` or `Whole book` by `to`. */
  label?: string | undefined
}

/** The way back at the top bar's start (Studio editor.css `.back`, kit.css `.bar .back`): ‹ and the word. */
export function BackButton({ to, onPress, short = false, label }: BackButtonProps) {
  const word = label ?? (to === "books" ? "Books" : "Whole book")
  const button = (
    <Button form="bar" className="pk-back" {...(onPress && { onPress })} {...(short && { "aria-label": word })}>
      <Icon name="left" />
      <span>{word}</span>
    </Button>
  )
  if (!short) return button
  return (
    <TooltipTrigger>
      {button}
      <Tooltip label={word} placement="bottom" offset={12} />
    </TooltipTrigger>
  )
}
