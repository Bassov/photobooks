import { Boxed } from "../boxed"

/* Item H7, spec rd-shelf 4.2: the upright tablet's limit, 768 × 1024: the pile holds up to eight books, so the first
   nine of the hundred stand in the phone's strip (no map: nine slots fit across the box). A hidden check page, not
   one of the spec's scenarios. */
export const name = "Tablet upright, 9 books"
export function Demo() {
  return <Boxed books={9} box={{ w: 768, h: 1024 }} />
}
