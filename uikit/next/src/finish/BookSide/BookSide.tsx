import "./BookSide.css"

export interface BookSideProps {
  /** The book's title, on its cover. */
  title: string
  /** The cover's photograph. */
  cover: string
  /** The facts under the book, one line. */
  facts: readonly string[]
}

/** The book's side of the Finish sheet (Studio editor.css `.sheet-obj`, `.crops`; kit.css `.k-obj`, `.k-objbook`;
 *  Designer spec rd-finish 3): `--paper`, the book 300 × 225 lifted with its eight crop marks, centred in the side's
 *  first 620 px (the box stays when the sheet grows), the facts 34 under it. The front cover is drawn here until
 *  rd-cover's cover component lands: the photograph and the title in small capitals. */
export function BookSide({ title, cover, facts }: BookSideProps) {
  return (
    <div className="pk-finish-book">
      <div className="pk-finish-book-box">
        <div>
          <div className="pk-finish-book-cover">
            <img src={cover} alt="" />
            <span className="pk-finish-book-title">{title}</span>
            <div className="pk-finish-crops" aria-hidden="true">
              {Array.from({ length: 8 }, (_, i) => (
                <i key={i} />
              ))}
            </div>
          </div>
          <p className="pk-finish-book-facts">
            {facts.map((f) => (
              <span key={f}>{f}</span>
            ))}
          </p>
        </div>
      </div>
    </div>
  )
}
