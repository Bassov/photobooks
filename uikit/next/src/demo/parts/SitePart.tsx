import { Site } from "../../shelf/Site/Site"

/** The published site (Designer spec rd-demo 4.1): rd-shelf's site with its eight sample books, as `#/screen/shelf`
 *  opens it. The session's books and the Oahu book in the hand come with X11 (`siteBookOf`). */
export function SitePart() {
  return <Site books="eight" />
}
