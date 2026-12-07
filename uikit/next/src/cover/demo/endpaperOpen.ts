import { createContext } from "react"
import type { EndpaperPhoto } from "../EndpaperPhoto/useEndpaperPhoto"
import type { EndpaperSide } from "../EndpaperSheet/EndpaperSheet"

/** The endpapers as the whole book shows them where the Cover stage provides them (spec rd-cover 4.5, 4.6,
 *  rd-cover-2 2): the book's colour, which the bar's colour pick sets, the Endpaper screen a click on a cell opens,
 *  and the photo each cell shows (C10: the back shows the front's while `Same on back endpaper` is on). Without a
 *  provider the whole book keeps rd-book's colour and its endpaper cells open nothing and show no photo. */
export interface EndpaperOpen {
  colour: string
  open: (side: EndpaperSide) => void
  photos?: Readonly<Record<EndpaperSide, EndpaperPhoto | null>>
}

export const EndpaperOpenContext = createContext<EndpaperOpen | null>(null)
