import { Poses } from "../../demo/Poses"

/* Item H1, spec rd-shelf 6 "Book": the closed book at `facing`, where SH01 holds `Ruby` in hand. */
export const name = "Facing"
export function Demo() {
  return <Poses pose="facing" />
}
