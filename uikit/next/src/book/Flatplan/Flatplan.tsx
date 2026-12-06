import { type CSSProperties, useContext, useLayoutEffect, useRef, useState } from "react"
import { CoverFace } from "../../cover/CoverFace/CoverFace"
import { CoverContext } from "../../cover/demo/coverContext"
import { EndpaperOpenContext } from "../../cover/demo/endpaperOpen"
import { BOOK_COLOR, type SampleBook } from "../demo/book"
import { FlatplanCell } from "../FlatplanCell/FlatplanCell"
import { SpreadPaper } from "../SpreadPaper/SpreadPaper"
import "./Flatplan.css"

/** Room above the grid (rd-book Spec 4.11): 0.44 of what the table leaves free, at least 24, when the grid fits
 *  with 48 px to spare; else 24 (the grid scrolls). At 1440 × 900 that is 84, as `02`. */
export function roomAbove(table: number, grid: number): number {
  const free = table - grid
  return free >= 48 ? Math.max(24, Math.round(free * 0.44)) : 24
}

/** The quiet count of a spread: its empty frames (`1 empty`), or none. */
export function emptyCount(book: SampleBook, index: number): string | undefined {
  const spread = book.spreads[index]
  if (!spread) return undefined
  const empty = spread.layout.frames.filter((_, k) => !spread.photos[k]).length
  return empty > 0 ? `${String(empty)} empty` : undefined
}

export interface FlatplanProps {
  book: SampleBook
  /** A click on a spread's paper: its index. */
  onOpen: (index: number) => void
}

/** An endpaper as the whole book shows it (kit.js `flatplan`'s `endpaper`): two leaves of the book's tint, the fold. */
const Endpaper = ({ colour, opens }: { colour: string; opens: boolean }) => (
  <div
    className="pk-fp-endpaper"
    data-opens={opens ? "" : undefined}
    style={{ "--pk-fp-tint": `color-mix(in srgb, ${colour} 72%, #fff)` } as CSSProperties}
  >
    <div className="pk-spread-gutter" />
  </div>
)

/** The whole book (Studio editor.css `.fp`, `.fp-grid`; kit.js `flatplan`): the cover, the front endpaper, the
 *  spreads, the back endpaper and the back cover in reading order, five columns at 1440 × 900 and fewer when a
 *  cell would be narrower than 232 (rd-book Spec 4.11). The grid stands 0.44 down the table's free height; a book
 *  taller than the table scrolls inside it. The cover and the back cover are rd-cover's `CoverFace`. */
export function Flatplan({ book, onOpen }: FlatplanProps) {
  const root = useRef<HTMLElement>(null)
  const grid = useRef<HTMLDivElement>(null)
  const [top, setTop] = useState(24)
  const cover = useContext(CoverContext)
  // the Cover stage's endpapers: the book's colour as its bar set it, a click opens the Endpaper screen
  const ends = useContext(EndpaperOpenContext)
  const colour = ends?.colour ?? BOOK_COLOR
  useLayoutEffect(() => {
    const r = root.current
    const g = grid.current
    if (!r || !g) return
    const fit = () => {
      setTop(roomAbove(r.clientHeight, g.getBoundingClientRect().height))
    }
    fit()
    const watch = new ResizeObserver(fit)
    watch.observe(r)
    watch.observe(g)
    return () => {
      watch.disconnect()
    }
  }, [])
  return (
    <section ref={root} className="pk-flatplan" aria-label="Whole book">
      <div className="pk-fp-wrap" style={{ paddingTop: top }}>
        <div ref={grid} className="pk-fp-grid" role="list">
          <FlatplanCell kind="cover" label="Cover">
            <CoverFace cover={cover} face="front" />
          </FlatplanCell>
          <FlatplanCell kind="endpaper" label="Endpaper" onOpen={ends ? () => ends.open("front") : undefined}>
            <Endpaper colour={colour} opens={ends !== null} />
          </FlatplanCell>
          {book.spreads.map((s, i) => (
            <FlatplanCell
              key={i}
              kind="spread"
              label={s.pages}
              count={emptyCount(book, i)}
              onOpen={() => {
                onOpen(i)
              }}
            >
              <SpreadPaper book={book} index={i} />
            </FlatplanCell>
          ))}
          <FlatplanCell kind="endpaper" label="Endpaper" onOpen={ends ? () => ends.open("back") : undefined}>
            <Endpaper colour={colour} opens={ends !== null} />
          </FlatplanCell>
          <FlatplanCell kind="back" label="Back cover">
            <CoverFace cover={cover} face="back" />
          </FlatplanCell>
        </div>
      </div>
    </section>
  )
}
