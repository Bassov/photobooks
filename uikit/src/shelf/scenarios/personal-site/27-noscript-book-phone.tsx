import { Boxed } from "../boxed"

/* SH27 (rd-prod-w8-1 §3, mock-up 86b): SH26 on an upright phone, 390 × 844. The book's address in its narrow form:
   the title at 18 in the phone's size, the facts and the line under it, a 42-tall `Shelf`. */
export const name = "No script, a book’s address, phone"
export function Demo() {
  return <Boxed books="eight" hold="noscript" start={{ link: "dublin-on-foot" }} box={{ w: 390, h: 844 }} />
}
