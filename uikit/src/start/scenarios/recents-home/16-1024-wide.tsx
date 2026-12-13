import type { BooksState } from "../../demo/books"
import { POLKA } from "../../demo/library"

/** B16 (spec rd-start 4.3, 5): B01 in a root 1024 × 768: side padding 32, four columns of 216, the
 *  sentence about a drop not shown. */
export const name = "1024 wide"
export const state: BooksState = { library: POLKA, root: { w: 1024, h: 768 } }
