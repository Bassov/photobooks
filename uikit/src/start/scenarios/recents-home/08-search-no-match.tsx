import type { BooksState } from "../../demo/books"
import { POLKA } from "../../demo/library"

/** B08 (spec rd-start 5): `norway` typed; `NoMatch` where the first book stood. Studio `01d`. */
export const name = "Search: no match"
export const state: BooksState = { library: POLKA, query: "norway" }
