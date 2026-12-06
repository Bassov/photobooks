import type { CSSProperties, ReactNode } from "react"
import "./TableNote.css"

export interface TableNoteProps {
  /** The point it is centred on, across the paper it stands under: px or any CSS length (`25%`). */
  at: number | string
  children: ReactNode
}

/** A note on the table under a paper (Studio kit.css `.k-spine-note`): one line, centred on its point, 14 px under
 *  the paper, with a 1 × 7 tick 10 px above the text. It stands in the paper's box (positioned). The tick is drawn,
 *  not read; the note is plain text. Later: the endpaper's notes at 25 % and 75 % (C9). */
export function TableNote({ at, children }: TableNoteProps) {
  const style = { left: typeof at === "number" ? `${String(at)}px` : at } as CSSProperties
  return (
    <span className="pk-tnote" style={style}>
      {children}
    </span>
  )
}
