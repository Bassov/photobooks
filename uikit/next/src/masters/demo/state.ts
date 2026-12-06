import { createElement, type ReactNode } from "react"
import { MasterTagButton } from "../MasterTagButton/MasterTagButton"
import { MastersRow } from "../MastersRow/MastersRow"
import { MASTER_OF, MASTERS, masterOf } from "./masters"

/* The masters demo's state: which master each spread takes. Kit only: the product keeps its own. Later items (M3,
   M5, M6) change it; at M1 it is the sample book's. */

/** Each spread's master by index (a letter, or null for none). */
export type MasterState = readonly (string | null)[]

export const START: MasterState = MASTER_OF

/** The Masters row above the whole book in Design (M2), for `BookDemo`'s `above`: the book's masters with how many
 *  spreads take each. `under`: the master drawn under the pointer as the scenario opens (MR02). */
export function rowOf(state: MasterState = START, { under }: { under?: string } = {}): ReactNode {
  const masters = MASTERS.map((m) => ({ ...m, used: state.filter((l) => l === m.letter).length }))
  return createElement(MastersRow, { masters, under })
}

/** The whole book's tags in Design: each spread's `MasterTagButton`, for `Flatplan`'s `tag` (index, pages). */
export function tagsOf(state: MasterState = START): (index: number, pages: string) => ReactNode {
  return (index, pages) => createElement(MasterTagButton, { master: masterOf(state[index] ?? null), pages })
}
