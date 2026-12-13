import type { BooksState } from "../../demo/books"
import { POLKA } from "../../demo/library"

/** B03 (spec rd-start 5): `Tyrol, March` in its field over the title, the whole title selected. Studio `01b`. */
export const name = "Rename"
export const state: BooksState = { library: POLKA, renameFor: "tyrol-in-march" }
