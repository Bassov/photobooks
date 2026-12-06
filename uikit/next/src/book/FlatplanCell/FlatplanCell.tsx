import { type KeyboardEvent, type ReactNode, useContext } from "react"
import { CoverOpenContext } from "./coverOpen"
import "./FlatplanCell.css"

/** What a cell of the whole book holds: the cover and the back cover are one page (the right and the left half
 *  of the cell), an endpaper and a spread two. */
export type FlatplanCellKind = "cover" | "endpaper" | "spread" | "back"

export interface FlatplanCellProps {
  kind: FlatplanCellKind
  /** The label's first words: `Cover`, `Endpaper`, `7–8`, `Back cover`. */
  label: string
  /** The quiet count after the notes (`1 empty`); its box stands empty without it. */
  count?: string
  /** The label row's right end (later: `Shuffle` and "…"); not rendered, it takes no room. */
  end?: ReactNode
  /** The paper: a spread, an endpaper or a cover's face. */
  children: ReactNode
  /** A click on the paper opens the spread. */
  onOpen?: () => void
}

/** One cell of the whole book (Studio editor.css `.fp-cell`, `.fp-paper`, `.fp-label`; kit.css `.k-single`,
 *  `.fp-cell.is-hover`): the paper on `--shadow-object`, the label row 24 tall under it. The row is rd-cover-3
 *  4.10.4: the notes group (the page numbers; the warning comes with B13), the count's box, the right end. The
 *  cell's name holds the label and the count, so a count out of sight is still read. */
export function FlatplanCell({ kind, label, count, end, children, onOpen }: FlatplanCellProps) {
  const name = kind === "spread" ? `Pages ${label}` : label
  // the cover and the back cover open the Cover screen where a stage provides it: a click, or Enter on the paper
  const openCover = useContext(CoverOpenContext)
  const toCover = !onOpen && (kind === "cover" || kind === "back") ? openCover : null
  const open = onOpen ?? toCover ?? undefined
  const keys = toCover
    ? {
        role: "link",
        tabIndex: 0,
        "aria-label": label,
        "data-opens": "",
        onKeyDown: (e: KeyboardEvent) => {
          if (e.key !== "Enter") return
          e.preventDefault()
          toCover()
        },
      }
    : {}
  return (
    <div className="pk-fp-cell" role="listitem" aria-label={count ? `${name}, ${count}` : name} data-kind={kind}>
      <div className="pk-fp-half">
        <div className="pk-fp-paper" onClick={open} {...keys}>
          {children}
        </div>
      </div>
      <div className="pk-fp-label">
        <span className="pk-fp-notes" aria-hidden="true">
          <span>{label}</span>
        </span>
        <span className="pk-fp-quiet" aria-hidden="true">
          {count ? <span>{count}</span> : null}
        </span>
        {end ? <span className="pk-fp-end">{end}</span> : null}
      </div>
    </div>
  )
}
