import type { BooksState } from "../../demo/books"
import { POLKA } from "../../demo/library"

/** B10 (spec rd-start 5): `ChangeFolderDialog`, asked by the folder's name. Studio `01e`. */
export const name = "Change folder"
export const state: BooksState = { library: POLKA, changeFolder: true }
