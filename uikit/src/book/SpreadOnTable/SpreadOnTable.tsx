import { type MouseEvent, type ReactNode, useCallback, useMemo, useState } from "react"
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
  /** What stands over the paper in its own box (the selected photo's ring and bar). */
  children?: ReactNode
  /** A click anywhere on the table's area. */
  onClick?: (e: MouseEvent<HTMLDivElement>) => void
}

/** A spread of the sample book on the table in Arrange (`OnTable` draws it): its `SpreadPaper`, and the quiet `+`
 *  of each text frame whose text is left out. */
export function SpreadOnTable({ book, index, crops, captions, children, onClick }: SpreadOnTableProps) {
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
  const frames = useMemo(() => Object.values(over), [over])
  return (
    <OnTable
      paper={<SpreadPaper book={book} index={index} crops={crops} captions={captions} onOver={onOver} />}
      frames={frames}
      onClick={onClick}
    >
      {children}
    </OnTable>
  )
}
