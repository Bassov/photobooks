import { Button } from "../../ui/Button/Button"
import { Icon } from "../../ui/Icon/Icon"
import "./BackButton.css"

export interface BackButtonProps {
  /** Where it leads: `books` from the whole book, `book` (the whole book) from a spread. */
  to: "books" | "book"
  onPress?: () => void
}

/** The way back at the top bar's start (Studio editor.css `.back`, kit.css `.bar .back`): ‹ and the word. */
export function BackButton({ to, onPress }: BackButtonProps) {
  return (
    <Button form="bar" className="pk-back" onPress={onPress}>
      <Icon name="left" />
      <span>{to === "books" ? "Books" : "Whole book"}</span>
    </Button>
  )
}
