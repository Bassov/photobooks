import { Boxed } from "../boxed"

/* SH12 (spec rd-shelf 5; the demo's review/shelf/67): a phone on its side, 844 × 390. The box is wide, so the books
   stand in the row; the short box's rules shrink the label and drop the lines. */
export const name = "Phone on its side"
export function Demo() {
  return <Boxed books="eight" box={{ w: 844, h: 390 }} />
}
