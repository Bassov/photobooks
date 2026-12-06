import type { BooksState } from "../../demo/books"
import { POLKA } from "../../demo/library"

/** B02 (spec rd-start 5): `Tyrol, March` with its menu open. Studio `01-start` as accepted. */
export const name = "Tile menu"
export const state: BooksState = { library: POLKA, menuFor: "tyrol-in-march" }
