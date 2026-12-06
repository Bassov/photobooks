import { Boxed } from "../boxed"

/* SH11 (spec rd-shelf 5, mock-up `55c`): the hundred on an upright phone, 390 × 844. The strip runs sideways a spine
   at a time; under it, in a band of its own, the map of the whole row, its frame over the spines whole in the strip. */
export const name = "Phone, 100 books"
export function Demo() {
  return <Boxed books={100} box={{ w: 390, h: 844 }} />
}
