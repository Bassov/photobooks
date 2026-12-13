import type { BooksState } from "../../demo/books"
import { POLKA } from "../../demo/library"

/** B07 (spec rd-start 5): `in` typed: `Japan, in the rain`, `Iceland, ring road`, `Dublin, on foot`, in the
 *  sort's order from the first place. Hand-off 4.2, words. */
export const name = "Search"
export const state: BooksState = { library: POLKA, query: "in" }
