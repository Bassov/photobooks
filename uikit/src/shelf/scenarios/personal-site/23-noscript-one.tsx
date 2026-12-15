import { Site } from "../../Site/Site"

/* SH23 (rd-prod-w8-1 §3, mock-up 87 fig 2): scripts off, one book. The list holds one row; its tick is the full 18
   (one book is the tallest of the books given). */
export const name = "No script, 1 book"
export function Demo() {
  return <Site books="one" hold="noscript" />
}
