import { Boxed } from "../boxed"

/* SH22 (rd-prod-w8-1 §3, mock-up 85b): `No script` on an upright phone, 390 × 844. The same page as SH19 in its
   narrow form: the name and the line at 18, the eight titles a row of 44 each, the phone's footer. */
export const name = "No script, phone"
export function Demo() {
  return <Boxed books="eight" hold="noscript" box={{ w: 390, h: 844 }} />
}
