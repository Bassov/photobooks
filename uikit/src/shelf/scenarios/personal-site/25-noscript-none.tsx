import { Site } from "../../Site/Site"

/* SH25 (rd-prod-w8-1 §3, mock-up 87 figs 2, 6): scripts off, no books. The empty shelf is the same page with scripts
   or without: `No books on this shelf yet.` where SH18 has it, no list. */
export const name = "No script, no books"
export function Demo() {
  return <Site books={0} hold="noscript" />
}
