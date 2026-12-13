import type { BooksState } from "../../demo/books"
import { ALBUMS, POLKA } from "../../demo/library"

/** B11 (spec rd-start 5): `Albums`, three books, the toast `Books are now kept in Albums` with `Switch back`
 *  (hand-off 4.3). */
export const name = "Folder changed"
export const state: BooksState = { library: ALBUMS, changedFrom: POLKA }
