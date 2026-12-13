import type { BooksState } from "../../demo/books"
import { POLKA } from "../../demo/library"

/** B01 (spec rd-start 5): the nine books, `Last edited`, at rest. Studio `01-start`. Also the index's shot. */
export const name = "Books"
export const state: BooksState = { library: POLKA }
