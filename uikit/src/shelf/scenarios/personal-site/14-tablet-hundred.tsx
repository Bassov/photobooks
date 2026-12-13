import { Boxed } from "../boxed"

/* SH14 (spec rd-shelf 5 and 4.2): the hundred on a tablet held upright, 768 × 1024. The pile holds up to eight books,
   so this is the phone's strip with its map, sized by the strip's own rules. */
export const name = "Tablet upright, 100 books"
export function Demo() {
  return <Boxed books={100} box={{ w: 768, h: 1024 }} />
}
