import { createContext } from "react"
import { COVER, type Cover } from "./cover"

/** The book's cover as the Cover screen last set it (design, colour, title font), for the whole book's Cover and
 *  Back cover cells. Without a provider: the sample cover. */
export const CoverContext = createContext<Cover>(COVER)
