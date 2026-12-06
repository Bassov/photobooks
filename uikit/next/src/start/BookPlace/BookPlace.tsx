import { Skeleton } from "../../ui/Skeleton/Skeleton"
import "./BookPlace.css"

/** A book's place while the library folder is read (spec rd-start 3 `BookPlace`, 4.2 "Reading the folder";
 *  Studio `.k-bookskel`, `.k-book.is-load`): a block of `--table` 160 tall at the book's width (kept inside
 *  its column), then two lines 116 and 148 wide, 16 and 37 px under it. No shimmer; hidden from assistive
 *  tech (the grid says it is busy). */
export function BookPlace({ width }: { width: number }) {
  return (
    <div className="pk-bookplace" aria-hidden="true">
      <Skeleton className="pk-bookplace-block" width={width} height={160} />
      <div className="pk-bookplace-t">
        <Skeleton line width={116} />
        <Skeleton line width={148} />
      </div>
    </div>
  )
}
