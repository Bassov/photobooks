import type { BooksState } from "../../demo/books"
import { POLKA } from "../../demo/library"

/** B05 (spec rd-start 5): `Tyrol, March` duplicated: `Tyrol, March (copy)` first, `edited just now`.
 *  Studio `27` row 1. */
export const name = "Duplicate"
export const state: BooksState = { library: POLKA, duplicated: ["tyrol-in-march"] }
