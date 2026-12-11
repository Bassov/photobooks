import { createContext } from "react"

/** The Spread panel's `Edit master` (rd-masters M236): what opens the spread's master on the table, given by the
 *  host (the demo's Design part, through `openFromSpread`). Under no host the button stays as drawn. */
export const EditMasterContext = createContext<((letter: string) => void) | undefined>(undefined)
