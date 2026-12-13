import type { BooksState } from "../../demo/books"
import { POLKA } from "../../demo/library"

/** B13 (spec rd-start 4.2 "Reading the folder", 5): the search, the sort and `New book…` off, a place at
 *  each book's place; after 2.4 s the books of B01 fade in (`&still=1` keeps the places). Studio `27` row 2. */
export const name = "Reading"
export const state: BooksState = { library: POLKA, reading: true }
