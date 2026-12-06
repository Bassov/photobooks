import { Site } from "../../Site/Site"

/* Item H6, spec rd-shelf 4.2 and `out/limit.json`: the first twenty of the hundred: at 1440 × 900 the row is long
   from twenty books. A hidden check page, not one of the spec's scenarios. */
export const name = "20 books"
export function Demo() {
  return <Site books={20} />
}
