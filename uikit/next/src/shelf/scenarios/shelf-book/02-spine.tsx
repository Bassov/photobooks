import { Poses } from "../../demo/Poses"

/* Item H1, spec rd-shelf 6 "Book": the book at `spine`, standing where the row's first spine stands. */
export const name = "Spine"
export function Demo() {
  return <Poses pose="spine" />
}
