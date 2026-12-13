import { useState } from "react"
import { Dialog } from "../../ui/Dialog/Dialog"
import { StartQuestion } from "../StartScreen/StartQuestion"

export interface RemoveBookDialogProps {
  /** The book asked about; `null`: no question. */
  title: string | null
  /** `Remove book`. */
  onRemove: () => void
  /** The question goes (after Cancel, Esc, or `Remove book`). */
  onClose: () => void
}

/** `Remove “<title>”?` (spec rd-start 4.2 "Remove", hand-off 4.3, Studio `01c`): the foundation's dialog with
 *  the ink button, `role="alertdialog"`; the focus starts on Cancel (no field). */
export function RemoveBookDialog({ title, onRemove, onClose }: RemoveBookDialogProps) {
  // the words stay while the dialog fades out after the question has gone
  const [shown, setShown] = useState(title)
  if (title !== null && title !== shown) setShown(title)
  return (
    <StartQuestion open={title !== null} onClose={onClose}>
      <Dialog tone="loss" title={`Remove “${shown ?? ""}”?`} confirm="Remove book" onConfirm={onRemove}>
        The book leaves your library folder. The photographs stay where they are.
      </Dialog>
    </StartQuestion>
  )
}
