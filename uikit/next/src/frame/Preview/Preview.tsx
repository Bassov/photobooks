import type { ReactNode } from "react"
import { Button } from "../../ui/Button/Button"
import { EmptyState } from "../../ui/EmptyState/EmptyState"
import { Icon } from "../../ui/Icon/Icon"
import "./Preview.css"

export interface PreviewProps {
  /** The book's title in the strip (ellipsis; it gives way in a narrow frame, the two buttons stay). */
  title: string
  /** The slot: the book in the hand and the reader (item R10, after stage `rd-shelf`). Absent: `EmptyState`
   *  "Not built yet" stands in it and `Open the book` is off. */
  book?: ReactNode
  /** The hint line under the book (`.pvw-hint`); its place follows the book, so it comes with the book (R10). */
  hint?: ReactNode
  /** `Open the book`: opens the book flat in the reader (R10). */
  onOpenBook?: () => void
  /** `Back to editing` (and Esc, through the host): closes the Preview. */
  onClose: () => void
  /** The layer fades out (`--t-move`) before it leaves. */
  leaving?: boolean
  onLeft?: () => void
}

/** Preview's layer (spec 4.9; Studio editor.css `.pvw`, `.pvw-top`, `.pvw-title`, `.pvw-hint`, preview.js
 *  `build`): over the whole frame, a 60 px strip with the title, the word `Preview`, `Open the book` and
 *  `Back to editing`; under it the slot for the book. The frame under it is inert (`PreviewHost`). */
export function Preview({ title, book, hint, onOpenBook, onClose, leaving, onLeft }: PreviewProps) {
  return (
    <div
      className="pk-preview"
      role="dialog"
      aria-modal="true"
      aria-label="Preview"
      data-leaving={leaving ? "" : undefined}
      onAnimationEnd={(e) => {
        if (leaving && e.target === e.currentTarget && e.animationName === "pk-preview-out") onLeft?.()
      }}
    >
      <div className="pk-preview-top">
        <b className="pk-preview-title">{title}</b>
        <span className="pk-preview-word">Preview</span>
        <span className="pk-preview-gap" />
        <Button form="main" isDisabled={book === undefined} onPress={onOpenBook}>
          <span>Open the book</span>
          <Icon name="arrow" />
        </Button>
        <Button className="pk-preview-close" onPress={onClose}>
          <Icon name="x" />
          <span>Back to editing</span>
        </Button>
      </div>
      <div className="pk-preview-slot">
        {book ?? <EmptyState title="Not built yet" text="Stage rd-shelf of the redesign brings the book." />}
      </div>
      {hint ? <p className="pk-preview-hint">{hint}</p> : null}
    </div>
  )
}
