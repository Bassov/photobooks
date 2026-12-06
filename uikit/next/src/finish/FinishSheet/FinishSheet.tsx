import { useEffect, useId, useRef, type KeyboardEvent, type MouseEvent, type ReactNode } from "react"
import { IconButton } from "../../ui/IconButton/IconButton"
import "./FinishSheet.css"

export interface FinishSheetProps {
  /** The sheet's title (`Finish`). */
  title: string
  /** The title line under it: the book's title. Describes the dialog. */
  lede: string
  /** The cross's word. */
  closeLabel: string
  /** Esc, the cross and a press on the scrim. */
  onClose: () => void
  /** The book's side at the left (`BookSide`). */
  side: ReactNode
  /** The cards, top to bottom. */
  children: ReactNode
}

/** The Finish sheet on its scrim (Studio editor.css `.scrim`, `.sheet`, `.sheet-x`, `.sheet-body`; kit.css
 *  `.k-finish`, `.scrim.is-top`, `.k-finish.is-grow`; Designer spec rd-finish 3, 4.1): 1040 wide, 620 tall at
 *  least, its top edge at `max(16, H / 2 − 310)` of its holder. The holder is the frame's (a positioned box):
 *  nothing here is `position: fixed`. On opening the focus goes to the element marked `data-autofocus`. */
export function FinishSheet({ title, lede, closeLabel, onClose, side, children }: FinishSheetProps) {
  const sheet = useRef<HTMLDivElement>(null)
  const titleId = useId()
  const ledeId = useId()
  useEffect(() => {
    const first = sheet.current?.querySelector<HTMLElement>("[data-autofocus]") ?? sheet.current
    first?.focus({ preventScroll: true })
  }, [])
  const onKeyDown = (e: KeyboardEvent) => {
    if (e.key !== "Escape") return
    e.stopPropagation()
    onClose()
  }
  const onScrim = (e: MouseEvent) => {
    if (e.target === e.currentTarget) onClose()
  }
  return (
    <div className="pk-finish-scrim" onClick={onScrim} onKeyDown={onKeyDown}>
      <div
        ref={sheet}
        className="pk-finish"
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={ledeId}
        tabIndex={-1}
      >
        <div className="pk-finish-x">
          <IconButton icon="x" label={closeLabel} keys="Esc" onPress={onClose} />
        </div>
        {side}
        <div className="pk-finish-body">
          <h2 id={titleId} className="pk-finish-title">
            {title}
          </h2>
          <p id={ledeId} className="pk-finish-lede">
            {lede}
          </p>
          {children}
        </div>
      </div>
    </div>
  )
}
