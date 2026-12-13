import { Boxed } from "../boxed"

/* SH13 (spec rd-shelf 5; the demo's review/shelf/69): a tablet held upright, 768 × 1024. The book in hand stands on
   a pile of the other seven, lying flat with their spines to the front. */
export const name = "Tablet upright, 8 books"
export function Demo() {
  return <Boxed books="eight" box={{ w: 768, h: 1024 }} />
}
