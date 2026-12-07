import { type CSSProperties, type ReactNode, useLayoutEffect, useRef, useState } from "react"
import { PAGE_MM } from "../CoverSet/layout"
import { tintOf, wordsOn } from "../demo/tone"
import { TableNote } from "../TableNote/TableNote"
// the fold: rd-book's `.pk-spread-gutter` (engine.css `.pb-gutter`)
import "../../book/SpreadPaper/SpreadPaper.css"
import "./EndpaperSheet.css"

export type EndpaperSide = "front" | "back"

/** The bar under the sheet (48) and its margins: the sheet is centred in what is left above it, as a spread is. */
const BAR_ZONE = 76

export interface SheetPlace {
  left: number
  top: number
  width: number
  height: number
}

/** Where the sheet stands on a table `tableW` × `tableH` (Studio kit.js `canvas` and `place`, a spread's size):
 *  as large as fits 56 px narrower than the table and 40 px lower than it less the bar's zone, centred on whole
 *  pixels. A spread's nudge to even pixels (rd-book) is for its guides; a sheet has none. */
export function sheetPlace(tableW: number, tableH: number, page: { w: number; h: number } = PAGE_MM): SheetPlace {
  const aspect = (2 * page.w) / page.h
  const h = tableH - BAR_ZONE
  const width = Math.max(0, Math.floor(Math.min(tableW - 56, (h - 40) * aspect)))
  const height = width / aspect
  return { left: Math.round((tableW - width) / 2), top: Math.round((h - height) / 2), width, height }
}

/** The notes under the halves, at 25 % and 75 % of the sheet (hand-off rd-cover 4.5, spec 4.5). */
const NOTES: Record<EndpaperSide, readonly [string, string]> = {
  front: ["Glued inside the front cover", "The first leaf of the book"],
  back: ["The last leaf of the book", "Glued inside the back cover"],
}

export const ENDPAPER_WORDS = "Drop a photo here, or leave the endpaper plain"

export interface EndpaperSheetProps {
  side: EndpaperSide
  /** The book's colour: both halves are its tint (72 % on white). */
  colour: string
  /** The photo laid across the sheet, under the fold (C10). Without it the sheet is plain and says what goes there. */
  photo?: ReactNode
  /** The photo's selection (C10): its ring and bar, beside the paper, which clips. */
  selection?: ReactNode
  /** A click on the sheet, or Enter or Space on it: selects its photo (C10). */
  onSelect?: () => void
}

/** An endpaper on the table (Studio kit.css `.k-endsheet`, `.k-endpaper`, `.k-coverdrop`, engine `.pb-gutter`;
 *  kit.js `endpaperEl`; screens `34`, `34c`): the sheet at a spread's size, lifted, both halves in the book's tint,
 *  the fold between them; a plain sheet's words in the middle of the right half, their tone and strength by the
 *  tint (rd-cover-2 4.6, `wordsOn`); the two notes under it. The sheet is a button named by its side and what it
 *  holds (spec 4.8); the notes are plain text after it. It fills the table and measures it. */
export function EndpaperSheet({ side, colour, photo, selection, onSelect }: EndpaperSheetProps) {
  const ref = useRef<HTMLDivElement>(null)
  const [table, setTable] = useState<{ w: number; h: number } | null>(null)
  useLayoutEffect(() => {
    const el = ref.current
    if (!el) return
    const read = () => {
      setTable((t) => (t && t.w === el.clientWidth && t.h === el.clientHeight ? t : { w: el.clientWidth, h: el.clientHeight }))
    }
    read()
    const ro = new ResizeObserver(read)
    ro.observe(el)
    return () => {
      ro.disconnect()
    }
  }, [])
  const at = table ? sheetPlace(table.w, table.h) : null
  const words = wordsOn(tintOf(colour))
  const name = `${side === "front" ? "Front" : "Back"} endpaper, ${photo ? "photo" : "plain"}`
  const [left, right] = NOTES[side]
  return (
    <div className="pk-endtable" ref={ref}>
      {at ? (
        <div className="pk-endsheet" style={{ left: at.left, top: at.top, width: at.width, height: at.height }}>
          <div
            className="pk-endsheet-paper"
            role="button"
            tabIndex={0}
            aria-label={name}
            data-side={side}
            style={{ "--pk-book": colour } as CSSProperties}
            onClick={onSelect}
            onKeyDown={(e) => {
              if (!onSelect || (e.key !== "Enter" && e.key !== " ")) return
              e.preventDefault()
              onSelect()
            }}
          >
            {photo}
            <div className="pk-spread-gutter pk-endsheet-fold" aria-hidden="true" />
            {photo ? null : (
              <span
                className="pk-endsheet-words"
                aria-hidden="true"
                data-tone={words.tone}
                data-full={words.alpha === 1 ? "" : undefined}
              >
                {ENDPAPER_WORDS}
              </span>
            )}
          </div>
          {selection}
          <TableNote at="25%">{left}</TableNote>
          <TableNote at="75%">{right}</TableNote>
        </div>
      ) : null}
    </div>
  )
}
