import type { BooksState } from "../../demo/books"
import { POLKA } from "../../demo/library"

/** B15 (spec rd-start 4.3, 5): 23 books, the nine repeated with `2`, `3` after the title: the part under
 *  the bar scrolls as a whole, the bar stays, 48 px under the last row. */
export const name = "Many books"
export const state: BooksState = { library: POLKA, many: 23 }
