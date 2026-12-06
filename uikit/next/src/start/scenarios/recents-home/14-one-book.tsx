import type { BooksState } from "../../demo/books"
import { ALBUMS } from "../../demo/library"

/** B14 (spec rd-start 5): `Albums` with `Ruby` alone. A search there that matches nothing says the
 *  one-book line (spec 4.2); removing the book (stage item S6) leads to A02's screen. */
export const name = "One book"
export const state: BooksState = { library: { ...ALBUMS, books: ["ruby-the-spaniel"] } }
