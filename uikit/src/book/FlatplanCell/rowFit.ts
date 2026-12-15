import { createContext } from "react"

/* The label row of a single page (Designer Spec rd-prod-w2-1 §3.1; hand-off 4.3, step 3): the row is half as wide as
   a spread's, so under the pointer `Shuffle` folds to its sign when the notes, the folded warning and the right end
   need more than the row. Steps 1 and 2 (the quiet count steps out, the warning folds to its triangle) are the row's
   own CSS; this one is by measure, as flex cannot order three steps. */

/** The warning folded to its triangle: 12 apart from the number, the triangle 11. */
const FOLDED_WARNING = 12 + 11
/** The right end with `Shuffle` in words: 12 apart, `Shuffle` 72, 2, "…" 24. */
const END_IN_WORDS = 12 + 72 + 2 + 24
/** Sub-pixel widths that round to the row's own width still fit. */
const SLACK = 0.01

export interface RowRoom {
  /** The page number's width (the number's span). */
  numberWidth: number
  /** Whether the row has a warning (`1 missing`). */
  warning: boolean
  /** The row's content width (its box less its 1 px padding each side). */
  room: number
}

/** Whether `Shuffle` folds to its sign: the number, the folded warning and the right end in words need more than
 *  the row (hand-off 4.3's table: `1` 114 and `110` 125 fit 131; `110` in 115 folds; with ▲ `1` 137 and `110` 148
 *  fold in 131; 114 fits 114). */
export function needsSign({ numberWidth, warning, room }: RowRoom): boolean {
  return numberWidth + (warning ? FOLDED_WARNING : 0) + END_IN_WORDS > room + SLACK
}

/** Whether the right end of the row it is in stands with `Shuffle`'s sign (24 × 22, the word away, the tooltip
 *  `Shuffle` with `S`). A cell gives it around its right end; without one, the word. */
export const ShuffleSignContext = createContext(false)
