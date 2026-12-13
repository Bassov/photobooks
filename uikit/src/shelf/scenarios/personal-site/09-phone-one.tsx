import { Boxed } from "../boxed"

/* SH09 (spec rd-shelf 5, 4.1, `54b`): one book on an upright phone, 390 × 844. No row of spines to run a thumb along
   and no line asking for it: the book stands alone in the pile's form, its label under it, 100 px above the footer. */
export const name = "Phone, 1 book"
export function Demo() {
  return <Boxed books="one" box={{ w: 390, h: 844 }} />
}
