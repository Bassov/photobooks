import type { ReactNode } from "react"
import { CoverFace } from "../../cover/CoverFace/CoverFace"
import { COVER } from "../../cover/demo/cover"
import { isSample } from "../../sample/photos"
import type { TileBook } from "../BookTile/BookTile"

/** The sample book's tile is drawn (Designer Spec rd-demo-book 2): its cover photo at 640 filling the tile and the
 *  title in the cover's own front face, at the tile's size; it waits in its photo's tone (CoverFace). Any other
 *  book: no face, `BookTile` shows its cover picture. */
export function sampleFace(book: TileBook): ReactNode {
  return book.cover !== undefined && isSample(book.cover) ? (
    <CoverFace cover={{ ...COVER, title: book.title, photo: { ...COVER.photo, src: book.cover } }} face="front" />
  ) : undefined
}
