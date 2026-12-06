import { Dialog } from "../../ui/Dialog/Dialog"
import { StartQuestion } from "../StartScreen/StartQuestion"

export interface ChangeFolderDialogProps {
  open: boolean
  /** How many books the library folder keeps. */
  count: number
  /** Its path line: `Pictures / Polka`. */
  path: string
  /** `Choose a folder…`: in the product Chrome's folder dialog; in the kit the other sample folder. */
  onChoose: () => void
  /** The question goes (after Cancel, Esc, or `Choose a folder…`). */
  onClose: () => void
}

/** The words of the question (spec rd-start 4.2 "The folder's name"; Designer decision: one book). */
export function changeFolderText(count: number, path: string): string {
  const stay = count === 1 ? `Your book stays in ${path}` : `Your ${String(count)} books stay in ${path}`
  return `Polka shows the books of one folder at a time. ${stay}, and nothing is moved or deleted. A folder with no books in it starts a new library.`
}

/** `Change the library folder?` (spec rd-start 4.2, hand-off 4.3, Studio `01e`): the foundation's plain
 *  dialog, the yellow button (nothing is lost); the focus starts on Cancel. */
export function ChangeFolderDialog({ open, count, path, onChoose, onClose }: ChangeFolderDialogProps) {
  return (
    <StartQuestion open={open} onClose={onClose}>
      <Dialog title="Change the library folder?" confirm="Choose a folder…" onConfirm={onChoose}>
        {changeFolderText(count, path)}
      </Dialog>
    </StartQuestion>
  )
}
