import type { CSSProperties, ReactNode } from "react"
import { CutText } from "../../settings/CutText/CutText"
import { bookBox, type BookTrim } from "./bookBox"
import "./BookSide.css"

export type { BookTrim } from "./bookBox"

export interface BookSideProps {
  /** The book's front cover, drawn in the book's place (the kit passes rd-cover's `CoverFace`, its photo at 640 px:
   *  the book is drawn at most 300 wide). */
  face?: ReactNode
  /** The facts under the book, one line. */
  facts: readonly string[]
  /** The book's trim: the box takes its proportion (M292, `bookBox`). */
  trim: BookTrim
}

/** The book's side of the Finish sheet (Studio editor.css `.sheet-obj`, `.crops`; kit.css `.k-obj`, `.k-objbook`;
 *  Designer spec rd-finish 3): `--paper`, the book in its proportion at height 225, at most 300 wide (M292; the
 *  sample 28 × 21 is 300 × 225), lifted with its eight crop marks on the box, centred in the side's first 620 px (the
 *  box stays when the sheet grows), the facts 34 under it. The front cover is the `face` slot. */
export function BookSide({ face, facts, trim }: BookSideProps) {
  const style = {
    "--pk-finish-book-w": `${String(bookBox(trim).width)}px`,
    aspectRatio: `${String(trim.w)} / ${String(trim.h)}`,
  } as CSSProperties
  return (
    <div className="pk-finish-book">
      <div className="pk-finish-book-box">
        <div>
          <div className="pk-finish-book-cover" style={style}>
            {face}
            <div className="pk-finish-crops" aria-hidden="true">
              {Array.from({ length: 8 }, (_, i) => (
                <i key={i} />
              ))}
            </div>
          </div>
          <p className="pk-finish-book-facts">
            {facts.map((f, i) =>
              i === facts.length - 1 ? (
                <CutText key={f} text={f} className="pk-finish-book-shop" />
              ) : (
                <span key={f}>{f}</span>
              ),
            )}
          </p>
        </div>
      </div>
    </div>
  )
}
