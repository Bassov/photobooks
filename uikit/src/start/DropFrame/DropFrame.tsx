import "./DropFrame.css"

export interface DropFrameProps {
  /** A folder is carried over the window. */
  over: boolean
}

/** The frame along the window's edge while a folder is carried over it (spec rd-start 3, hand-off 4.4; the
 *  Studio demo's `.dropframe`): the whole window is the target, the label says what a drop does. Never in
 *  the pointer's way; `aria-hidden` (the toast or the next screen says the result). */
export function DropFrame({ over }: DropFrameProps) {
  return (
    <div className="pk-dropframe" aria-hidden="true" data-over={over ? "" : undefined}>
      <span>Drop to make a book</span>
    </div>
  )
}
