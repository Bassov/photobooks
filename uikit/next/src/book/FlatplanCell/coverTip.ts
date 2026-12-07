import { createContext } from "react"

/** The Cover cell drawn under the pointer with its font note's tooltip open as a scenario opens (rd-cover-3 CV50,
 *  Studio `02k`); the first real move, press or key hands over. Without it the cell starts at rest. */
export const CoverTipContext = createContext(false)
