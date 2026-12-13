import { Site } from "../../Site/Site"

/* SH02 (spec rd-shelf 5, 4.1, `54`): a shelf with one book, Ruby. The demo as it is: the book in hand in the middle
   with its label, the count `1 book` and the year. */
export const name = "1 book"
export function Demo() {
  return <Site books="one" />
}
