import { Button as AriaButton } from "react-aria-components"
import { Icon } from "../../ui/Icon/Icon"
import type { SavingState } from "../types"
import "./SavingWord.css"

export interface SavingWordProps {
  /** null while the folder is read and the book made: nothing is written yet. */
  state: SavingState | null
  /** `Not saved`: bring back the toast that says why. */
  onShowWhy?: (() => void) | undefined
}

const WORDS = { saved: "Saved", unsaved: "Unsaved changes", saving: "Saving…" } as const

/** The book's saving state after the size button (Studio kit.css `.k-saved`, `.k-notsaved`; hand-off 4.3).
 *  `failed` is a button: the library folder could not be written. */
export function SavingWord({ state, onShowWhy }: SavingWordProps) {
  if (state === null) return null
  if (state === "failed")
    return (
      <AriaButton className="pk-notsaved" {...(onShowWhy && { onPress: onShowWhy })}>
        <Icon name="tri" />
        <span>Not saved</span>
      </AriaButton>
    )
  return (
    <span className="pk-saved" role="status" data-state={state}>
      {WORDS[state]}
    </span>
  )
}
