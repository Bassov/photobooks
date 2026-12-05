import type { BooksState } from "../../demo/books"
import { POLKA } from "../../demo/library"

/** B06 (spec rd-start 5): `Iceland, ring road` is `Grandmother Vera’s ninetieth at Lake Garda`, 64 pages:
 *  one line with an ellipsis, whole in the tooltip. Studio `27` row 1. */
export const name = "Long title"
export const state: BooksState = {
  library: POLKA,
  retitle: { "iceland-by-defender": { title: "Grandmother Vera’s ninetieth at Lake Garda", pages: 64 } },
}
