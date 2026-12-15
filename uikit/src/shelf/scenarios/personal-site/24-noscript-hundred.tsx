import { Site } from "../../Site/Site"

/* SH24 (rd-prod-w8-1 §3, mock-up 85c): scripts off, the hundred. From 20 books the list runs in columns
   (`is-long`): four of 325 at 1440, 25 rows; the page is taller than the window and the root scrolls. */
export const name = "No script, 100 books"
export function Demo() {
  return <Site books={100} hold="noscript" />
}
