import { BackButton } from "../../frame/BackButton/BackButton"
import "./SettingsBar.css"

export interface SettingsBarProps {
  /** Where Settings was opened from: `book` from the editor, `books` from Start (hand-off 4.1). */
  back: "book" | "books"
  onBack?: () => void
  /** The word after the back button. */
  title: string
}

/** The Settings page's top bar (spec 3; Studio `K.shell({ start: true })`): Start's bar, 56 tall, no ground and no
 *  hairline; rd-frame's back button at 16, then, 10 px on, the page's word. Nothing at the right. */
export function SettingsBar({ back, onBack, title }: SettingsBarProps) {
  return (
    <header className="pk-set-bar">
      <BackButton to={back} label={back === "book" ? "Back to the book" : undefined} onPress={onBack} />
      <span className="pk-set-bar-title">{title}</span>
    </header>
  )
}
