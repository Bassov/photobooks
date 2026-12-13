import { createContext, useContext } from "react"
import type { FrameMode } from "../demo/state"

/** The top bar's joins where its stage's demo stands in the demo's walk with no walk of its own (Design, Masters and
 *  a master being edited run under no walk: `demo/parts/DesignPart.tsx`), so the bar is no dead end there (Designer
 *  spec rd-demo 4.3, 4.5). Each takes `leave`, the bar's own way back, which gives the place's changes to the book
 *  first. Outside the demo the context is `null` and the bar does what it does on its page. */
export interface BarJoins {
  /** `‹ Books` of the whole book: Start. */
  toBooks: (leave: () => void) => void
  /** `…` › `Settings`: Settings › Library, its way back the book. */
  toSettings: (leave: () => void) => void
  /** `Finish`: the sheet over the book. */
  finish: (leave: () => void) => void
  /** `Preview`: the book as the place now has it (the host opens the layer). */
  preview?: (leave: () => void) => void
  /** The mode switch, where the bar's own switch does not reach the walk (Masters, a master being edited). */
  mode?: (mode: FrameMode, leave: () => void) => void
}

export const BarJoinsContext = createContext<BarJoins | null>(null)

export const useBarJoins = () => useContext(BarJoinsContext)
