import { createElement, type ReactNode } from "react"
import { MasterTagButton } from "../MasterTagButton/MasterTagButton"
import { MASTER_OF, masterOf } from "./masters"

/* The masters demo's state: which master each spread takes. Kit only: the product keeps its own. Later items (M3,
   M5, M6) change it (`masterOps.ts`); at M1 it is the sample book's. */

/** Each spread's master by index (a letter, or null for none). */
export type MasterState = readonly (string | null)[]

export const START: MasterState = MASTER_OF

/** The whole book's tags in Design: each spread's `MasterTagButton`, for `Flatplan`'s `tag` (index, pages). */
export function tagsOf(state: MasterState = START): (index: number, pages: string) => ReactNode {
  return (index, pages) => createElement(MasterTagButton, { master: masterOf(state[index] ?? null), pages })
}
