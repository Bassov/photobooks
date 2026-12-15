import { createContext, useContext } from "react"

/* What a link that leaves Polka does when pressed (rd-prod-w7 KS2). With no gate it leaves: the link opens its new
   tab. A gate takes the press instead, with the link's href, and the link goes nowhere: the demo's walk (Designer
   spec rd-demo 4.5, X10) gives one that says `leaves` with the link's host. */

/** Takes the press of a link that leaves, with its href. */
export type OutGate = (href: string) => void

/** The gate of the links below it; `null` (the default): they leave. */
export const OutGateContext = createContext<OutGate | null>(null)

export const useOutGate = (): OutGate | null => useContext(OutGateContext)
