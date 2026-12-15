import { Site } from "../../Site/Site"

/* Item KH6 (rd-prod-w8-1 §2.3, §2.4): the first nineteen of the hundred with scripts off, one under the list's
   20-book limit: one column 640 wide. A hidden check page, not one of the spec's scenarios. */
export const name = "19 books, no script"
export function Demo() {
  return <Site books={19} hold="noscript" />
}
