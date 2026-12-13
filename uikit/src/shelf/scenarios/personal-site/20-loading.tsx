import { Site } from "../../Site/Site"

/* SH20 (spec rd-shelf 5, hand-off 3 "loading"): before the shelf is whole nothing is shown, the paper only. */
export const name = "Before the shelf is whole"
export function Demo() {
  return <Site books="eight" hold="loading" />
}
