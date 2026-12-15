import { sets } from "../../demo/books"
import type { Book } from "../../site/engine"
import { Boxed } from "../boxed"

/* SH28 (rd-prod-w8-1 §3, mock-up 87 fig 3): scripts off on an upright phone, 390 × 844, two long titles. Two books
   of the hundred taken by value and retitled: the first runs to two lines with its year after the last word, the
   second is not Latin. One module-level array (planned on first use), so the site mounts once. */
export const name = "No script, long titles"
let long: Book[] | undefined
const LONG = (): Book[] => {
  if (long) return long
  const hundred = sets.first(100)
  const of = (title: string) => hundred.find((b) => b.title === title) as Book
  long = [
    { ...of("Scotland, the north coast"), title: "Scotland, the north coast, with the tent and both dogs" },
    { ...of("New Zealand, south island"), title: "Камчатка, август" },
  ]
  return long
}
export function Demo() {
  return <Boxed books={LONG()} hold="noscript" box={{ w: 390, h: 844 }} />
}
