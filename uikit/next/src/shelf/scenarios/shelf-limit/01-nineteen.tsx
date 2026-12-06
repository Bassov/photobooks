import { Site } from "../../Site/Site"

/* Item H6, spec rd-shelf 4.2 and `out/limit.json`: the first nineteen of the hundred, one under the 1440 × 900 limit,
   so the fit keeps the demo's layout (no long row). A hidden check page, not one of the spec's scenarios. */
export const name = "19 books"
export function Demo() {
  return <Site books={19} />
}
