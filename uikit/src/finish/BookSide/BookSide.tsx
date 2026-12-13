import { CoverFace } from "../../cover/CoverFace/CoverFace"
import { COVER } from "../../cover/demo/cover"
import { CutText } from "../../settings/CutText/CutText"
import "./BookSide.css"

export interface BookSideProps {
  /** The book's title, on its cover. */
  title: string
  /** The cover's photograph (the 640 px rendition: the book is drawn 300 wide). */
  cover: string
  /** The facts under the book, one line. */
  facts: readonly string[]
}

/** The book's side of the Finish sheet (Studio editor.css `.sheet-obj`, `.crops`; kit.css `.k-obj`, `.k-objbook`;
 *  Designer spec rd-finish 3): `--paper`, the book 300 × 225 lifted with its eight crop marks, centred in the side's
 *  first 620 px (the box stays when the sheet grows), the facts 34 under it. The front cover is rd-cover's
 *  `CoverFace`: the sample book's cover (*Photo all over*, the title set low in ink), its photo at 640 px. */
export function BookSide({ title, cover, facts }: BookSideProps) {
  return (
    <div className="pk-finish-book">
      <div className="pk-finish-book-box">
        <div>
          <div className="pk-finish-book-cover">
            <CoverFace cover={{ ...COVER, title, photo: { ...COVER.photo, src: cover } }} face="front" />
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
