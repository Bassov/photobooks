import { BOOK, FOCUS, type SampleBook } from "../../book/demo/book"
import { BookDemo } from "../../book/demo/BookDemo"
import { CoverDemo } from "../../cover/demo/CoverDemo"
import { DesignDemo } from "../../design/demo/DesignDemo"
import { DEFAULT_VIEWS } from "../../design/demo/state"
import { ROWS_13 } from "../../finish/demo/check"
import { FinishDemo } from "../../finish/demo/FinishDemo"
import type { FinishStart } from "../../finish/demo/state"
import { UploadsHost } from "../../finish/demo/UploadsHost"
import { tagsOf } from "../../masters/demo/state"
import { tagDemo } from "../../masters/demo/TagDemo"
import type { Session } from "../session"

/** rd-masters' Masters row above the whole book in Design (what `#/screen/masters` opens first). */
const MastersRow = tagDemo({ row: true })

/** The open book as rd-book's demos take it. */
const bookOf = (s: Session): SampleBook =>
  s.open ? { title: s.open.title, size: s.open.size, pages: s.open.pages, spreads: s.open.spreads } : BOOK

/** The Finish sheet from the session's cards (the check rows are screen 13's until X9 counts the book's). */
function finishOf(s: Session): FinishStart {
  const { options, pdf, uploads } = s.finish
  const start: FinishStart = {
    open: true,
    check: ROWS_13,
    options,
    pdf,
    publish: uploads.publish,
    site: uploads.site,
    hosting: uploads.hosting,
    online: uploads.online,
    folder: uploads.folder,
  }
  return s.open ? { ...start, shop: s.open.shop } : start
}

/** The open book (Designer spec rd-demo 4.1): where the session stands in it, each place mounting its stage's demo
 *  from a start made of the session. No joins yet (X6–X9): a stage's own Back and links stay its own. */
export function BookPart({ s }: { s: Session }) {
  const book = bookOf(s)
  if (s.finish.open) return <UploadsHost start={finishOf(s)} render={(start) => <FinishDemo start={start} />} />
  const at = s.at
  switch (at.view) {
    case "book":
      return <BookDemo start={{ mode: "arrange", view: "book", spread: FOCUS, book }} />
    case "spread":
      return at.mode === "design" ? (
        <DesignDemo start={{ spread: at.spread, views: DEFAULT_VIEWS }} />
      ) : (
        <BookDemo start={{ mode: "arrange", view: "spread", spread: at.spread, book }} />
      )
    case "masters":
    case "master":
      return (
        <MastersRow
          start={{ mode: "design", view: "book", spread: FOCUS, tags: s.open ? tagsOf(s.open.masters) : tagsOf() }}
        />
      )
    case "cover":
      return <CoverDemo start={{ view: "cover", pages: book.pages }} />
    case "endpaper":
      return <CoverDemo start={{ view: "endpaper", side: at.side }} />
  }
}
