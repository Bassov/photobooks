import type { BooksState } from "../../demo/books"
import { POLKA } from "../../demo/library"

/** B04 (spec rd-start 5): `RemoveBookDialog` for `Tyrol, March`. Studio `01c`. */
export const name = "Remove"
export const state: BooksState = { library: POLKA, removeFor: "tyrol-in-march" }
