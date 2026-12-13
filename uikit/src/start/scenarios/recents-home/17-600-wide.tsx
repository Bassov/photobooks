import type { BooksState } from "../../demo/books"
import { POLKA } from "../../demo/library"

/** B17 (spec rd-start 4.3, 5): B01 in a root 600 × 800: side padding 20, the heading in two lines, two
 *  columns of 272, gaps 16 / 36. */
export const name = "600 wide"
export const state: BooksState = { library: POLKA, root: { w: 600, h: 800 } }
