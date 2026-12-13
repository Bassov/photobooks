import type { BooksState } from "../../demo/books"
import { POLKA } from "../../demo/library"
import type { BarMenuState } from "../../StartBar/StartBar"

/** B18 (spec rd-start 5): B01 with the bar's "…" menu open. Studio `02c`. */
export const name = "The “…” menu"
export const state: BooksState & BarMenuState = { library: POLKA, barMenu: true }
