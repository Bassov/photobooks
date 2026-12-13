import type { BooksState } from "../../demo/books"
import { POLKA } from "../../demo/library"

/** B12 (spec rd-start 5): B01 with a folder carried over the window, the frame shown. Studio `01f`. */
export const name = "Drop a folder"
export const state: BooksState = { library: POLKA, drop: true }
