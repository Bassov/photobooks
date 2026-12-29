import { DialogTrigger } from "react-aria-components"
import { Dialog } from "../../ui/Dialog/Dialog"
import { NumRange } from "../../ui/NumRange/NumRange"

/** A photo about to leave the book: the pages of the spread whose frame holds it, or `null` when it is in no frame;
 *  `missing` when its file is not in the book's folder (a folder that only waits for access does not count). */
export interface RemovedPhoto {
  pages: string | null
  missing?: boolean
}

/** The dialog's words (hand-off 4.9, Studio `02i`). */
export interface RemoveWords {
  title: string
  text: string
  confirm: string
}

/** "1–2", "1–2 and 3–4", "1–2, 3–4 and 5–6". */
const joined = (list: readonly string[]) =>
  list.length < 2 ? (list[0] ?? "") : `${list.slice(0, -1).join(", ")} and ${list.at(-1) ?? ""}`

/** What the dialog says before photos leave the book, or `null` when none is in a frame: those leave without a
 *  question (hand-off 4.9). One photo: `Remove this photo from the book?`; several: `Remove 3 photos from the
 *  book?` with how many are in frames and on which pages. The files stay in the book's folder; a missing file is
 *  not in it, as the missing files list says, and several photos with one missing say nothing of their files. */
export function removeWords(photos: readonly RemovedPhoto[], folder: string): RemoveWords | null {
  const pages = photos.flatMap((p) => (p.pages === null ? [] : [p.pages]))
  if (pages.length === 0) return null
  const missing = photos.some((p) => p.missing === true)
  if (photos.length === 1) {
    const file = missing ? `The file is not in ${folder}.` : `The file stays in ${folder}.`
    return {
      title: "Remove this photo from the book?",
      text: `It is in a frame on pages ${pages[0] ?? ""}. That frame will be empty. ${file}`,
      confirm: "Remove photo",
    }
  }
  const n = photos.length
  const k = pages.length
  const where = joined([...new Set(pages)])
  const lead =
    k === 1
      ? `1 of them is in a frame, on pages ${where}. That frame will be empty.`
      : `${k === n ? `All ${String(n)}` : `${String(k)} of them`} are in frames, on pages ${where}. Those frames will be empty.`
  return {
    title: `Remove ${String(n)} photos from the book?`,
    text: missing ? lead : `${lead} The files stay in ${folder}.`,
    confirm: "Remove photos",
  }
}

export interface RemovePhotosDialogProps {
  /** The photos to remove; the dialog stands only while one of them is in a frame. */
  photos: readonly RemovedPhoto[]
  /** The book's photo folder, where the files stay. */
  folder: string
  isOpen: boolean
  onOpenChange: (open: boolean) => void
  onConfirm: () => void
}

/** The question before photos in frames leave the book (Studio `02i`): the plain dialog, 400 wide on the scrim,
 *  `Cancel` and the ink button (something is lost). Cancel and Esc change nothing. Also the review row's cross
 *  (rd-book B14). */
export function RemovePhotosDialog({ photos, folder, isOpen, onOpenChange, onConfirm }: RemovePhotosDialogProps) {
  const words = removeWords(photos, folder)
  if (!words) return null
  return (
    <DialogTrigger isOpen={isOpen} onOpenChange={onOpenChange}>
      <Dialog tone="loss" title={words.title} confirm={words.confirm} onConfirm={onConfirm}>
        {/* rd-book M202: the pages with the wide digit dash */}
        <p>
          <NumRange>{words.text}</NumRange>
        </p>
      </Dialog>
    </DialogTrigger>
  )
}
