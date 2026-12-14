import { useContext, useMemo } from "react"
import { CoverFace } from "../../cover/CoverFace/CoverFace"
import { CoverContext } from "../../cover/demo/coverContext"
import { coverNote } from "../../cover/demo/coverNote"
import { EndpaperOpenContext } from "../../cover/demo/endpaperOpen"
import { fontLostLine } from "../../cover/demo/fontWords"
import { EndpaperImage } from "../../cover/EndpaperPhoto/EndpaperPhoto"
import type { EndpaperPhoto } from "../../cover/EndpaperPhoto/useEndpaperPhoto"
import { BOOK_COLOR, type SampleBook, type Spread } from "../demo/book"
import { cropsOf } from "../demo/paper"
import { rowFor } from "../demo/useLayouts"
import { type EndpaperSide, EndpapersContext } from "../FlatplanCell/endpapers"
import type { CellNote } from "../FlatplanCell/FlatplanCell"
import { SpreadPaper } from "../SpreadPaper/SpreadPaper"
import type { PlanCell } from "../types"
import { EndpaperPaper, Plan, type PlanViewProps } from "./Plan"

export { roomAbove, type SpreadActions } from "./Plan"

/** A spread's empty frames. */
const emptyOf = (spread: Spread) => spread.layout.frames.filter((_, k) => !spread.photos[k]).length
/** A spread's frames whose files are missing. */
const missingOf = (spread: Spread) => spread.layout.frames.filter((_, k) => spread.photos[k]?.missing).length

/** The quiet count of a spread: its empty frames (`1 empty`), or none. */
export function emptyCount(book: SampleBook, index: number): string | undefined {
  const spread = book.spreads[index]
  const empty = spread ? emptyOf(spread) : 0
  return empty > 0 ? `${String(empty)} empty` : undefined
}

/** The warning of a spread: its frames whose files are missing (`1 missing`; hand-off 4.8), or none. */
export function missingCount(book: SampleBook, index: number): string | undefined {
  const spread = book.spreads[index]
  const gone = spread ? missingOf(spread) : 0
  return gone > 0 ? `${String(gone)} missing` : undefined
}

export interface FlatplanProps extends PlanViewProps {
  book: SampleBook
  /** The key each spread keeps while others come and go (`bookOps`); default its index. */
  keys?: readonly number[]
}

/** The cells around the spreads (their keys are no spread's). */
const COVER: PlanCell = { key: -1, kind: "cover", label: "Cover", pages: 1, side: "right" }
const FRONT_END: PlanCell = { key: -2, kind: "endpaper", label: "Endpaper", pages: 2 }
const BACK_END: PlanCell = { key: -3, kind: "endpaper", label: "Endpaper", pages: 2 }
const BACK: PlanCell = { key: -4, kind: "cover", label: "Back cover", pages: 1, side: "left" }

const spreadCell = (spread: Spread, key: number): PlanCell => ({
  key,
  kind: "spread",
  label: spread.pages,
  pages: 2,
  empty: emptyOf(spread),
  missing: missingOf(spread),
})

/** The sample book's whole book (rd-book Spec 4.11): its cells for `Plan`, each spread's `SpreadPaper` in the paper
 *  slot, the covers as rd-cover's `CoverFace`, the endpapers in the book's colour with their photos, and the Cover
 *  stage's contexts read here (the cover, its note, the endpapers it opens). */
export function Flatplan({ book, keys, ...view }: FlatplanProps) {
  // one cell a spread while the spread and the masters stay the same: `Plan` draws a spread cell again only when
  // its cell changes (rd-book R68 M224)
  const cache = useMemo(() => new WeakMap<Spread, PlanCell>(), [book.masters, book.masterList])
  const cells = useMemo(
    () => [
      COVER,
      FRONT_END,
      ...book.spreads.map((s, i) => {
        const key = keys?.[i] ?? i
        const had = cache.get(s)
        if (had?.key === key) return had
        const cell = spreadCell(s, key)
        cache.set(s, cell)
        return cell
      }),
      BACK_END,
      BACK,
    ],
    [book.spreads, keys, cache],
  )
  // the Cover cell's one note (rd-cover-3 3.1, rd-cover C4): the cover is the stage's (the sample's, with its photo,
  // where no stage provides one)
  const cover = useContext(CoverContext)
  const note = (narrow: boolean): CellNote | null => {
    const n = coverNote(cover, narrow)
    if (!n) return null
    return { kind: n.kind, text: n.text, name: n.name, ...(n.lost === undefined ? {} : { said: fontLostLine(n.lost) }) }
  }
  // the Cover stage's endpapers: the book's colour as its bar set it, a click opens the Endpaper screen, and each
  // one's photo across the cell (rd-cover C10, hand-off 4.6); Book settings' keeps them while endpapers are off
  const ends = useContext(EndpaperOpenContext)
  const shown = useContext(EndpapersContext)
  const colour = ends?.colour ?? BOOK_COLOR
  const photos = ends?.photos ?? (shown.photos as Readonly<Record<EndpaperSide, EndpaperPhoto | null>> | undefined)
  return (
    <Plan
      {...view}
      cells={cells}
      paper={(_, i) => <SpreadPaper book={book} index={i} crops={cropsOf(book.spreads[i])} dropSize="cell" />}
      cover={<CoverFace cover={cover} face="front" />}
      back={<CoverFace cover={cover} face="back" />}
      endpaper={(side) => {
        const photo = photos?.[side]
        return (
          <>
            <EndpaperPaper colour={colour} opens={ends !== null} />
            {photo ? <EndpaperImage photo={photo} /> : null}
          </>
        )
      }}
      coverNote={note}
      onOpenEndpaper={ends ? (side) => ends.open(side) : undefined}
      shuffleOff={(i) => {
        const s = book.spreads[i]
        // a spread with an arrangement of its own: its Custom row (rd-book-1 2.6)
        return !s || rowFor(s, s.layout).length < 2
      }}
    />
  )
}
