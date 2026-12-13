import type { HoldRule } from "../../../core/arrival"
import type { BooksState } from "../../demo/books"
import { POLKA } from "../../demo/library"

/** L3 `demo-wait-cover-start` (Designer Spec rd-demo-book-1 7, 8 check 6): B01 while the sample book's cover
 *  photograph (91) has not arrived. Its tile waits in the photo's tone with the title drawn at once; the eight
 *  other books are files and come as before. */
export const name = "Cover arriving"
export const state: BooksState = { library: POLKA }
export const hold: HoldRule = { late: ["91"] }
