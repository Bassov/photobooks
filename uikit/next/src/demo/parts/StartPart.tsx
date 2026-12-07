import { BooksDemo } from "../../start/demo/BooksDemo"
import { FirstRunStart } from "../../start/demo/FirstRunDemo"
import { placeOf } from "../places"
import type { Session } from "../session"

/** Start (Designer spec rd-demo 4.1): the first run from the session's library while it has no book, else the
 *  books. rd-start's books screen takes a scenario's name, not a start: its `Books` scenario is the sample library
 *  (X5 gives it the session's books). */
export function StartPart({ s }: { s: Session }) {
  if (placeOf(s) === "First run") return <FirstRunStart first={{ library: s.library }} />
  return <BooksDemo scenario="Books" />
}
