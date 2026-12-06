import { createContext } from "react"
import type { EndpaperSide } from "../EndpaperSheet/EndpaperSheet"

/** The endpapers as the whole book shows them where the Cover stage provides them (spec rd-cover 4.5, rd-cover-2
 *  2): the book's colour, which the bar's colour pick sets, and the Endpaper screen a click on a cell opens.
 *  Without a provider the whole book keeps rd-book's colour and its endpaper cells open nothing. */
export interface EndpaperOpen {
  colour: string
  open: (side: EndpaperSide) => void
}

export const EndpaperOpenContext = createContext<EndpaperOpen | null>(null)
