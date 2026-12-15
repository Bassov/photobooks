import { type CSSProperties, type MouseEvent, type ReactNode, useCallback, useMemo, useState } from "react"
import type { SampleBook } from "../demo/book"
import type { Frame } from "../types"
import { type Crop, SpreadPaper } from "../SpreadPaper/SpreadPaper"
import { OnTable } from "./OnTable"

export interface SpreadOnTableProps {
  book: SampleBook
  index: number
  /** The crop of each frame (`SpreadPaper`). */
  crops?: readonly Crop[]
  /** The caption of each frame (`SpreadPaper`). */
  captions?: readonly string[]
  /** What stands over the paper in its own box (the selected photo's ring and bar): fractions of the page when
   *  `side` is given. */
  children?: ReactNode
  /** A click anywhere on the table's area. */
  onClick?: (e: MouseEvent<HTMLDivElement>) => void
  /** A single page (rd-prod-w2-1 §2, §3.3): the spread `index` is drawn as its half on this side, as the Studio's
   *  `pageOf` cuts it (the spread at twice the page's width, moved left by a page for a right-hand page), so the
   *  fold's own shade stays on the page's bound edge. */
  side?: "left" | "right" | undefined
}

/** The page's window on its spread: the page's box, nothing of the other half. */
const PAGE: CSSProperties = { overflow: "hidden", borderRadius: "inherit" }
const SPREAD: Readonly<Record<"left" | "right", CSSProperties>> = {
  left: { width: "200%" },
  right: { width: "200%", marginLeft: "-100%" },
}

/** A frame of the spread as fractions of its page on `side`. */
const onPage = (f: Frame, side: "left" | "right"): Frame => ({
  x: (f.x - (side === "right" ? 0.5 : 0)) * 2,
  y: f.y,
  w: f.w * 2,
  h: f.h,
})

/** A spread of the sample book on the table in Arrange (`OnTable` draws it): its `SpreadPaper`, and the quiet `+`
 *  of each text frame whose text is left out; or one page of it (`side`). */
export function SpreadOnTable({ book, index, crops, captions, children, onClick, side }: SpreadOnTableProps) {
  // text frames whose text is left out, by id: their quiet `+` (rd-demo-1 4.4)
  const [over, setOver] = useState<Readonly<Record<string, Frame>>>({})
  const onOver = useCallback((id: string, box: Frame | null) => {
    setOver((was) => {
      if (box) return { ...was, [id]: box }
      if (!(id in was)) return was
      const { [id]: _, ...rest } = was
      return rest
    })
  }, [])
  const frames = useMemo(() => {
    const all = Object.values(over)
    return side ? all.map((f) => onPage(f, side)) : all
  }, [over, side])
  const paper = <SpreadPaper book={book} index={index} crops={crops} captions={captions} onOver={onOver} />
  return (
    <OnTable
      paper={
        side ? (
          <div className="pk-ontable-page" data-side={side} style={PAGE}>
            <div style={SPREAD[side]}>{paper}</div>
          </div>
        ) : (
          paper
        )
      }
      frames={frames}
      onClick={onClick}
      side={side}
    >
      {children}
    </OnTable>
  )
}
