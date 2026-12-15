import { Site } from "../../Site/Site"

/* SH26 (rd-prod-w8-1 §3, mock-up 86): a link to a book of the eight (`start.link`, the link name as SH16 writes
   it) with scripts turned off. The book's own address as `noScriptMarkup` writes it: the title, the label's three
   facts, the line that says why the book does not open, and `Shelf` back to the shelf's address. */
export const name = "No script, a book’s address"
export function Demo() {
  return <Site books="eight" hold="noscript" start={{ link: "dublin-on-foot" }} />
}
