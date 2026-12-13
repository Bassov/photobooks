import { createContext, type ReactNode } from "react"

/** What the Cover screen puts beside its front face (C7: `CoverPhoto`, the photo's selection). Only the Cover screen
 *  provides it: the whole book's cells and the bar's designs draw the face alone. */
export const CoverPhotoSlot = createContext<ReactNode>(null)
