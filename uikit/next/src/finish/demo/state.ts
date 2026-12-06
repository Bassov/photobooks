/* The Finish demo's state (Designer spec rd-finish 4.4): whether the sheet is open, and each card's state.
   N1: the cards are at rest; N5 and N6 add the runs, results and failures (`rest → run → done | fail`).
   Kit only: the product keeps its own. */

/** A card's state. N1 draws `rest` only. */
export type CardState = "rest"

export interface FinishStart {
  open: boolean
  pdf: CardState
  publish: CardState
  site: CardState
}

/** Every scenario of N1: the sheet open, the three cards at rest (screen 13). */
export const AT_REST: FinishStart = { open: true, pdf: "rest", publish: "rest", site: "rest" }

export const opened = (s: FinishStart): FinishStart => (s.open ? s : { ...s, open: true })
export const closed = (s: FinishStart): FinishStart => (s.open ? { ...s, open: false } : s)
