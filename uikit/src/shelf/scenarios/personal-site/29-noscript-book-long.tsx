import { sets } from "../../demo/books"
import type { Book } from "../../site/engine"
import { Boxed } from "../boxed"

/* SH29 (rd-prod-w8-1 §3, mock-up 87 fig 5): a book's address with scripts off on an upright phone, 390 × 844, its
   title too long for one line. `Scotland, the north coast` of the hundred, taken by value: its own title fits one
   line at 390 (339 of 354), so it is retitled to the start of SH28's long title. The title balances onto two lines,
   and the facts, the line and `Shelf` stand one line lower than SH27's. One module-level array, so the site mounts
   once. */
export const name = "No script, a book’s address, long title"
let books: Book[] | undefined
const BOOKS = (): Book[] => {
  if (books) return books
  books = sets
    .first(100)
    .map((b) => (b.title === "Scotland, the north coast" ? { ...b, title: "Scotland, the north coast, with the tent" } : b))
  return books
}
export function Demo() {
  return <Boxed books={BOOKS()} hold="noscript" start={{ link: "scotland-the-north-coast" }} box={{ w: 390, h: 844 }} />
}
