import { BooksStart } from "../../start/demo/BooksDemo"
import { FirstRunStart } from "../../start/demo/FirstRunDemo"
import type { Session } from "../session"

/** Start (Designer spec rd-demo 4.1): the first run from the session's library while it has no book, else the
 *  session's library and its books. Start's controls call the walk's joins (spec 4.5). */
export function StartPart({ s }: { s: Session }) {
  if (s.library === null || s.books.length === 0) return <FirstRunStart first={{ library: s.library }} />
  return <BooksStart start={{ library: s.library, books: s.books }} />
}
