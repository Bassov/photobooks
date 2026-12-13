import { createContext, type ReactNode } from "react"

/** Something the whole book's spreads may take is in the pointer's hand (rd-masters M5: a master carried from the
 *  row): `at` is the spread under the pointer that takes it (by index; null: none), `word` its drop word. While it
 *  is set no paper lifts and the hover row is away; the tags stay. Through a context because the demo that holds
 *  the hand is not the one that draws the whole book. */
export interface FlatplanTake {
  at: number | null
  word: ReactNode
}

export const FlatplanTakeContext = createContext<FlatplanTake | null>(null)
