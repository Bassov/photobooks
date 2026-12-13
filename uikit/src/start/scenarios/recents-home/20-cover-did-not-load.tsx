import type { HoldRule } from "../../../core/arrival"
import type { BooksState } from "../../demo/books"
import { POLKA } from "../../demo/library"

/** L4 `demo-wait-toast` (Designer Spec rd-demo-book-1 4, 7): B01 when the sample book's cover photograph (91) did
 *  not arrive. Its tile keeps the photo's tone with the title; one toast says it with `Try again`. */
export const name = "Cover did not load"
export const state: BooksState = { library: POLKA }
export const hold: HoldRule = { fail: ["91"] }
