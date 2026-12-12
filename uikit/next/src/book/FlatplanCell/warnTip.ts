import { createContext } from "react"

/** What a spread's folded warning says under the pointer (rd-masters hand-off 4.3, M7): the first line of the toast
 *  the book opened with (rd-book 4.8, `1 photo is not in` and the book's folder), provided by the stage that shows the whole
 *  book with its tags. Without it the triangle says its own words (`1 missing`). */
export const WarnTipContext = createContext<string | null>(null)
