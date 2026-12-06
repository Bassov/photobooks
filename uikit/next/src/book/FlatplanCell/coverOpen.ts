import { createContext } from "react"

/** Opens the Cover screen from the whole book's Cover and Back cover cells (rd-cover hand-off 4.6, Designer spec
 *  rd-cover 4.5: a click, or Enter on the focused cell). The stage that has the screen provides it around the whole
 *  book; without it those cells open nothing. */
export const CoverOpenContext = createContext<(() => void) | null>(null)
