import type { BooksState } from "../../demo/books"
import { POLKA } from "../../demo/library"

/** B09 (spec rd-start 5): the sort's list open, `Last edited` ticked. Studio `27` row 3. */
export const name = "Sort"
export const state: BooksState = { library: POLKA, sortOpen: true }
