import { Site } from "../../Site/Site"

/* SH08 (spec rd-shelf 5, mock-up `55b`): the hundred, along the row: `Utah, by Beetle` in hand with its place from
   x 372, the map's frame over the books whole in the box, the pointer resting on `Patagonia` in the map, named; the
   year label under the name (`2015`) is not shown (spec rd-shelf-1 2.1). */
export const name = "100 books, along the row"
export function Demo() {
  return <Site books={100} start={{ link: "utah-by-beetle", place: 372, over: "Patagonia" }} />
}
