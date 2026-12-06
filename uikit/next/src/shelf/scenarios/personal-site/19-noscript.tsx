import { Site } from "../../Site/Site"

/* SH19 (spec rd-shelf 5; the demo's review/shelf/70): a browser with scripts turned off. The page's markup as it
   stands and the line that says why there are no books; the scene is not started. */
export const name = "No script"
export function Demo() {
  return <Site books="eight" hold="noscript" />
}
