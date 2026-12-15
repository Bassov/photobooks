import type { DesignFrame, DesignGrid } from "../design/types"

/* The masters' data as the parts take it (rd-prod-w4 KM1): pure, no sample and no demo. */

/** A master of the book: its letter (its place in the row, never typed), its name and what its panel sets (rd-masters
 *  M9): its grid, `Same on all sides` and the page-number switch. A master made in the row has none of its own yet
 *  and takes A's (`gridOfMaster`, `numbersOn`). */
export interface Master {
  letter: string
  name: string
  grid?: DesignGrid
  /** `Same on all sides`: a margin typed sets all four. */
  same?: boolean
  /** `Show on this master`: the page numbers' `#` chips on the master and the numbers of its spreads. */
  numbers?: boolean
  /** Its texts, text frames of its own spread (rd-masters M11), as typed, moved and drawn there; its letter's sample
   *  texts when not set (`textsOf`). */
  texts?: readonly DesignFrame[]
}
