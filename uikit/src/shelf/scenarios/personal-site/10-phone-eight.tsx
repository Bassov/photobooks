import { Boxed } from "../boxed"

/* SH10 (spec rd-shelf 5; the demo's review/shelf/28-phone-first-frame): an upright phone, 390 × 844. The book in
   hand faces you above its label; every book is a spine in the strip under it, the chosen one raised. */
export const name = "Phone, 8 books"
export function Demo() {
  return <Boxed books="eight" box={{ w: 390, h: 844 }} />
}
