import { Site } from "../../Site/Site"

/* Item KH6 (rd-prod-w8-1 §2.3, §2.4): the first twenty of the hundred with scripts off: from 20 books the list runs
   in columns (`is-long`). A hidden check page, not one of the spec's scenarios. */
export const name = "20 books, no script"
export function Demo() {
  return <Site books={20} hold="noscript" />
}
